import { atom, read, update } from 'claude-code'
import type { Child, EngineInterface, Register } from 'claude-code'

import type { Player, Speed } from '../types'
import { voiceOf } from './voice'
import { sentencesOf } from './words'

const SPEEDS: readonly Speed[] = [1, 1.25, 1.5, 1.75, 2]
const QUIET: Player = { state: 'quiet', what: 'reply', text: '', place: 0, isNewer: false, trouble: '' }

const player = atom({ plugin: 'smallbox-cli-player', key: 'player' } as const, QUIET)
const speed = atom({ plugin: 'smallbox-cli-player', key: 'speed' } as const, 1 as Speed)
const selected = atom({ plugin: 'smallbox-cli-player', key: 'selected' } as const, '')
const unclickable = atom({ plugin: 'smallbox-cli-player', key: 'isUnclickable' } as const, false)

const YES = 'Yes, turn it on'
const NO = 'No, leave it as it is'

// To Claude Code, two quick clicks on a button are a double-click. It selects the word there, or the whole row after three.
const OWN_WORDS = new Set('[ ] [-] \u25ba Play Pause Go on From the start new whole reply selection'.split(' '))
const isOwn = (text: string) => text.split(/\s+/).every(word => OWN_WORDS.has(word) || SPEEDS.some(one => word === `${one}x`))

const change = ($: EngineInterface, how: (now: Player) => Player) => update($, player, how)

// The program that is speaking now, and how often one was started or stopped.
// Whoever waited and finds a higher number has been replaced, and does nothing.
let voice: Child | undefined
let turn = 0

// Claude Code says it with each drawing, and it stays the same as long as the window is open.
let isFullScreen: boolean | undefined

async function hush($: EngineInterface): Promise<number> {
  const mine = (turn += 1)
  const child = voice
  voice = undefined

  if (child !== undefined) await $.process.close({ token: child }).catch(() => undefined)

  return mine
}

/** Reads a text aloud from one of its sentences on, until its end or until somebody stops it. */
async function speak($: EngineInterface, reading: Pick<Player, 'what' | 'text' | 'place' | 'isNewer'>): Promise<void> {
  const { place } = reading
  const mine = await hush($)
  const sentences = sentencesOf(reading.text)
  if (mine !== turn) return

  if (sentences.length === 0) {
    $.ui.toast('There is nothing to read here yet.')
    return
  }

  await change($, () => ({ ...reading, state: 'reading', trouble: '' }))

  let trouble = ''

  try {
    const { sysname } = await $.session.machine()
    const { token } = await $.process.open({ argv: voiceOf(sysname, await read($, speed)) })

    if (mine !== turn) {
      await $.process.close({ token })
      return
    }

    voice = token
    await $.process.send({ token, text: `${sentences.slice(place).join('\n')}\n` })
    await $.process.end({ token })

    let numbers = ''
    let complaint = ''

    for (;;) {
      const piece = await $.process.read({ token })
      if (mine !== turn) return

      if ('exit' in piece) {
        if (piece.exit.code !== 0) trouble = complaint.trim().split(/\r?\n/)[0] || 'it ended too early'
        break
      }

      if (!('text' in piece)) continue

      if (piece.stream === 'stderr') {
        complaint += piece.text
        continue
      }

      // The voice writes the number of each sentence just before it reads it.
      const whole = (numbers += piece.text).split('\n')
      numbers = whole.pop() ?? ''
      const last = whole.at(-1)

      if (last !== undefined) {
        await change($, now => (mine === turn ? { ...now, place: place + Number(last) } : now))
      }
    }
  } catch (error) {
    trouble = error instanceof Error ? error.message : String(error)
  }

  if (mine !== turn) return
  voice = undefined
  // After trouble the place stays, so that one can try again from there.
  await change($, now => ({ ...now, state: trouble === '' ? 'quiet' : 'paused', trouble }))
}

/** What Claude wrote last, in the conversation that is on the screen. */
async function lastReply($: EngineInterface, agentId: string | undefined): Promise<string> {
  for (const last of [30, 4096]) {
    const rows = await $.session.messages(agentId === undefined ? { last } : { agentId, last })
    if ('deny' in rows) return ''

    const reply = rows.findLast(row => row.role === 'assistant' && row.text.trim() !== '')
    if (reply !== undefined) return reply.text
  }

  return ''
}

async function playReply($: EngineInterface, agentId: string | undefined): Promise<void> {
  const reply = await lastReply($, agentId)
  void begin($, 'reply', reply)
}

async function pause($: EngineInterface): Promise<void> {
  await hush($)
  await change($, now => ({ ...now, state: 'paused' }))
}

const begin = ($: EngineInterface, what: Player['what'], text: string) =>
  speak($, { what, text, place: 0, isNewer: false })

const goOn = async ($: EngineInterface) => speak($, await read($, player))

/** Each click is one step faster, and after the fastest comes the voice's own speed again. */
async function changeSpeed($: EngineInterface): Promise<void> {
  let next: Speed = 1
  await update($, speed, now => (next = SPEEDS[SPEEDS.indexOf(now) + 1] ?? 1))
  await $.store.set('speed', next)

  if ((await read($, player)).state === 'reading') await goOn($)
}

/** Only in full screen does Claude Code get the clicks. So the player asks for it, once and never again. */
async function offerFullScreen($: EngineInterface): Promise<void> {
  // For a screen reader, Claude Code never uses the full screen.
  if ((await $.session.info()).isScreenReader) return
  await update($, unclickable, () => true)

  // Whoever has chosen the other screen has answered already.
  if ((await $.store.get('hasAskedForFullScreen')) === true || (await $.settings.read({ key: 'tui' })) === 'default') return

  // Nobody gets a question in the middle of a sentence.
  while ((await $.prompt.read()).text !== '') await $.clock.sleep(700)

  const answer = await $.ui
    .ask('The Play button can only be clicked when Claude Code is in full screen. Turn on full screen?', { header: 'Play button', options: [YES, NO] })
    .catch(() => NO)

  await $.store.set('hasAskedForFullScreen', true)
  if (answer === YES) await $.command.run({ command: 'tui', args: 'fullscreen' })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const kept = await $.store.get('speed')
    await update($, speed, () => SPEEDS.find(one => one === kept) ?? 1)
    // When this plugin is loaded again the voice has ended. The place is still there.
    await change($, now => (now.state === 'reading' ? { ...now, state: 'paused' } : now))

    if (e.surface === 'terminal') {
      let seen = ''
      let isOffered = false
      // Nothing tells a plugin that somebody has selected a text, so it looks.
      $.clock.every(700, async () => {
        if (isFullScreen === false && !isOffered) {
          isOffered = true
          // When it can't be turned on, the row still says how.
          void offerFullScreen($).catch(() => undefined)
        }

        const text = (await $.ui.selection())?.text.trim() ?? ''
        if (text === seen) return
        seen = text
        await update($, selected, () => (sentencesOf(text).length > 0 && !isOwn(text) ? text : ''))
      })
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId === undefined && e.answer.trim() !== '') {
      await change($, now => (now.state === 'quiet' ? now : { ...now, isNewer: true }))
    }

    return result
  })

  on('session.end', { reason: 'clear' }, async ($, e, next) => {
    await hush($)
    await change($, () => QUIET)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey) return next(e)
    isFullScreen = e.viewport?.isFullscreen

    const { Box, Button, Text } = $.ui.resolve(e)
    const { state, what, text, isNewer, trouble } = await read($, player)
    const pace = await read($, speed)
    const marked = await read($, selected)
    const isUnclickable = await read($, unclickable)
    const { agentId } = e.props.view

    const play =
      state === 'quiet' ? '\u25ba Play'
      : isNewer ? '\u25ba Play the new reply'
      : what === 'selection' ? '\u25ba Play the whole reply'
      : '\u25ba From the start'

    return (
      <Box gap="sm">
        {state === 'reading' && (
          <Button key="pause" label="Pause" variant="primary" onPress={() => pause($)} />
        )}
        {state === 'paused' && (
          <Button key="go-on" label={'\u25ba Go on'} variant="primary" onPress={() => void goOn($)} />
        )}
        {(state !== 'reading' || isNewer || what === 'selection') && (
          <Button
            key="play"
            label={play}
            variant={state === 'quiet' ? 'primary' : 'secondary'}
            onPress={() => playReply($, agentId)}
          />
        )}
        {marked !== '' && !(state === 'reading' && what === 'selection' && text === marked) && (
          <Button key="selection" label={'\u25ba Play selection'} onPress={() => void begin($, 'selection', marked)} />
        )}
        <Button key="speed" label={`${pace}x`} onPress={() => void changeSpeed($)} />
        {trouble !== '' && <Text>The voice stopped: {trouble}</Text>}
        {isUnclickable && <Text>To click: /tui fullscreen</Text>}
      </Box>
    )
  })
}
