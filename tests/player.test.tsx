import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const ROW = {
  plugin: 'smallbox-cli-player',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

const START = { cwd: '/', surface: 'terminal', isInteractive: true } as const

const HINT = 'To click: /tui fullscreen'
const window = (isFullscreen?: boolean) => ({ ...ROW, surface: 'terminal', viewport: { columns: 80, rows: 24, isFullscreen } }) as const

const said = (text: string) => ({ role: 'assistant' as const, text, toolUses: [] })

/** A computer whose voice needs one second for each sentence, and makes no sound. */
function computer(on: On, kept: Record<string, unknown> = {}) {
  const clock = mock.clock(on)
  const voices: { argv: string; lines: string[]; at: number; isClosed: boolean }[] = []
  const world = {
    clock,
    voices,
    rows: [said('One. Two. Three.')] as object[],
    marked: undefined as string | undefined,
    toasts: [] as string[],
    breaks: false,
    isScreenReader: false,
    settings: {} as Record<string, unknown>,
    questions: [] as string[],
    answer: undefined as string | undefined,
    draft: '',
    commands: [] as string[],
  }

  mock.store(on, kept)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId }) as never)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.machine', () => ({
    value: { sysname: 'Windows_NT', release: '', machine: '', packageManagers: [], runtimes: [] },
  }))
  on('session.messages', () => ({ value: world.rows }) as never)
  on('session.info', () => ({ value: { transcriptPath: '', isScreenReader: world.isScreenReader } }) as never)
  on('settings.read', () => ({ value: world.settings }) as never)
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    const { question } = (e as unknown as { questions: { question: string }[] }).questions[0]!
    world.questions.push(question)
    return (world.answer === undefined ? { deny: 'Escape' } : { result: { answers: { [question]: world.answer } } }) as never
  })
  on('prompt.read', () => ({ value: { text: world.draft } }) as never)
  on('command.run', (_, e) => {
    world.commands.push(`/${e.command} ${e.args}`)
    return { text: '' }
  })
  on('ui.selection', () => ({ value: world.marked === undefined ? undefined : { text: world.marked } }))
  on('ui.toast', (_, e) => {
    world.toasts.push(e.text ?? '')
    return { value: undefined }
  })
  on('process.open', (_, e) => {
    voices.push({ argv: e.argv.join(' '), lines: [], at: 0, isClosed: false })
    return { value: {} }
  })
  on('process.send', (_, e) => {
    voices.at(-1)!.lines = e.text.trimEnd().split('\n')
    return { value: undefined }
  })
  on('process.end', () => ({ value: undefined }))
  on('process.close', () => {
    voices.at(-1)!.isClosed = true
    return { value: undefined }
  })
  on('process.read', async () => {
    const now = voices.at(-1)!
    if (now.at > 0) await clock.sleep(1000)
    if (world.breaks) {
      return now.at++ === 0
        ? { value: { stream: 'stderr', text: 'No sound card.\r\nAt line:1' } }
        : { value: { exit: { code: 1, signal: null } } }
    }
    return now.at < now.lines.length
      ? { value: { stream: 'stdout', text: `${now.at++}\r\n` } }
      : { value: { exit: { code: 0, signal: null } } }
  })

  return world
}

describe('the player', () => {
  test('stands above the prompt', async ($, on) => {
    computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Play', '1x'])
  })

  // The voice is in the computer that Claude Code runs on, so a phone gets no button.
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    test(`stands only in the terminal, not here: ${surface}`, async ($, on) => {
      computer(on)
      await $.session.start(START)
      const ui = await $.ui.mount({ ...ROW, surface })
      expect(await ui.findAll({ type: 'Button' })).toHaveLength(0)
    })
  }

  test('reads the last thing Claude wrote, to its end', async ($, on) => {
    const { rows, voices, clock } = computer(on)
    rows.push(said('**The** last [reply](x.md). It has `two` sentences.'), said(''), { role: 'user', text: 'Mine.', toolUses: [] })
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    expect(voices[0]?.lines).toEqual(['The last reply.', 'It has two sentences.'])
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['Pause', '1x'])

    await clock.advance(2000)
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Play', '1x'])
    expect(voices).toHaveLength(1)
  })

  test('pauses, and goes on with the same sentence', async ($, on) => {
    const { voices, clock } = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    await clock.advance(1000)
    await ui.press({ key: 'pause' })
    expect(voices[0]?.isClosed).toBe(true)
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Go on', '\u25ba From the start', '1x'])

    await clock.advance(60_000)
    expect(voices).toHaveLength(1)
    await ui.press({ key: 'go-on' })
    expect(voices[1]?.lines).toEqual(['Two.', 'Three.'])

    await clock.advance(1000)
    await ui.press({ key: 'pause' })
    await ui.press({ key: 'go-on' })
    expect(voices[2]?.lines).toEqual(['Three.'])

    await ui.press({ key: 'pause' })
    await ui.press({ key: 'play' })
    expect(voices[3]?.lines).toEqual(['One.', 'Two.', 'Three.'])
  })

  test('reads faster from the sentence it is at, and remembers it', async ($, on) => {
    const { voices, clock } = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    expect(voices[0]?.argv).toContain('$voice.Rate = 0;')
    await clock.advance(1000)
    await ui.press({ key: 'speed' })
    expect(voices[0]?.isClosed).toBe(true)
    expect(voices[1]?.argv).toContain('$voice.Rate = 2;')
    expect(voices[1]?.lines).toEqual(['Two.', 'Three.'])
    expect((await ui.find({ key: 'speed' }))?.text).toBe('1.25x')

    await ui.press({ key: 'pause' })
    await ui.press({ key: 'speed' })
    expect((await ui.find({ key: 'speed' }))?.text).toBe('1.5x')
    expect(voices).toHaveLength(2)
  })

  test('gets faster with each click, and after the fastest comes the first speed again', async ($, on) => {
    const { voices } = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
    await ui.press({ key: 'play' })

    const seen: (string | undefined)[] = []
    for (let click = 0; click < 5; click++) {
      await ui.press({ key: 'speed' })
      seen.push((await ui.find({ key: 'speed' }))?.text)
    }

    expect(seen).toEqual(['1.25x', '1.5x', '1.75x', '2x', '1x'])
    expect(voices.map(voice => voice.argv.match(/Rate = (\d+);/)?.[1])).toEqual(['0', '2', '3', '5', '6', '0'])
  })

  for (const [kept, text] of [[1.5, '1.5x'], [2, '2x'], [3, '1x'], ['fast', '1x'], [undefined, '1x']] as const) {
    test(`begins with the speed of the last time, when there is one: ${kept}`, async ($, on) => {
      computer(on, kept === undefined ? {} : { speed: kept })
      await $.session.start(START)
      const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
      expect((await ui.find({ key: 'speed' }))?.text).toBe(text)
    })
  }

  test('goes on when Claude answers again, and offers the new reply', async ($, on) => {
    const { rows, voices } = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
    const end = { answer: 'New.', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

    await $.turn.complete(end)
    expect((await ui.find({ key: 'play' }))?.text).toBe('\u25ba Play')

    await ui.press({ key: 'play' })
    await $.turn.complete({ ...end, agentId: 'helper' })
    expect(await ui.find({ key: 'play' })).toBeUndefined()

    rows.push(said('New.'))
    await $.turn.complete(end)
    expect(voices[0]?.isClosed).toBe(false)
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['Pause', '\u25ba Play the new reply', '1x'])

    await ui.press({ key: 'pause' })
    expect((await ui.find({ key: 'play' }))?.text).toBe('\u25ba Play the new reply')
    await ui.press({ key: 'go-on' })
    expect(voices[1]?.lines).toEqual(['One.', 'Two.', 'Three.'])
    await ui.press({ key: 'play' })
    expect(voices[2]?.lines).toEqual(['New.'])
    expect(await ui.find({ key: 'play' })).toBeUndefined()
  })

  test('reads only what is selected', async ($, on) => {
    const world = computer(on)
    const { voices, clock } = world
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    world.marked = '  only this. And this. '
    await clock.advance(700)
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Play', '\u25ba Play selection', '1x'])

    await ui.press({ key: 'selection' })
    expect(voices[0]?.lines).toEqual(['only this.', 'And this.'])
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['Pause', '\u25ba Play the whole reply', '1x'])

    world.marked = undefined
    await clock.advance(700)
    await ui.press({ key: 'pause' })
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Go on', '\u25ba Play the whole reply', '1x'])

    world.marked = '---'
    await clock.advance(700)
    expect(await ui.find({ key: 'selection' })).toBeUndefined()
  })

  // To Claude Code, two quick clicks on a button are a double-click, and it selects the word there. Three select the row.
  test('never offers to read its own buttons', async ($, on) => {
    const world = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
    const row = async () => (await ui.findAll({ type: 'Button' })).map(button => button.text)

    const select = async (text: string | undefined) => {
      world.marked = text
      await world.clock.advance(700)
    }
    const quickClicks = async () => {
      const labels = await row()
      for (const text of [...labels.flatMap(label => label.split(' ')), `${labels.map(label => `[ ${label} ]`).join(' ')}      [-]`]) {
        await select(text)
        expect({ text, row: await row() }).toEqual({ text, row: labels })
      }
    }

    await quickClicks()
    await ui.press({ key: 'play' })
    await ui.press({ key: 'pause' })
    await quickClicks()
    await $.turn.complete({ answer: 'New.', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' })
    await quickClicks()

    await select('Play it from the start.')
    expect(await row()).toContain('\u25ba Play selection')
    await ui.press({ key: 'selection' })
    await ui.press({ key: 'pause' })
    await select(undefined)
    await quickClicks()
  })

  test('says it when the voice stops by itself, and keeps the place', async ($, on) => {
    const world = computer(on)
    world.breaks = true
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    await world.clock.advance(1000)
    expect((await ui.find({ type: 'Text', text: /stopped/ }))?.text).toBe('The voice stopped: No sound card.')

    world.breaks = false
    await ui.press({ key: 'go-on' })
    expect(await ui.find({ type: 'Text', text: /stopped/ })).toBeUndefined()
    expect(world.voices[1]?.lines).toEqual(['One.', 'Two.', 'Three.'])
  })

  test('says it when there is nothing to read', async ($, on) => {
    const world = computer(on)
    world.rows = []
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    expect(world.toasts).toEqual(['There is nothing to read here yet.'])
    expect(world.voices).toHaveLength(0)
    expect((await ui.find({ key: 'play' }))?.text).toBe('\u25ba Play')
  })

  test('is quiet after a clear, and paused after it was loaded again', async ($, on) => {
    const { voices } = computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

    await ui.press({ key: 'play' })
    await $.session.start(START)
    expect((await ui.find({ key: 'go-on' }))?.text).toBe('\u25ba Go on')

    await ui.press({ key: 'go-on' })
    await $.session.end({ reason: 'clear', sessionId: 's', resume: {} } as never)
    expect(voices.at(-1)?.isClosed).toBe(true)
    expect((await ui.findAll({ type: 'Button' })).map(button => button.text)).toEqual(['\u25ba Play', '1x'])
  })

  test('leaves the place to a question of Claude Code itself', async ($, on) => {
    computer(on)
    await $.session.start(START)
    const ui = await $.ui.mount({ ...ROW, props: { ...ROW.props, hasSurvey: true }, surface: 'terminal' })
    expect(await ui.findAll({ type: 'Button' })).toHaveLength(0)
  })
})

// Claude Code gets the clicks only in full screen, and not everybody has that from the start.
describe('a window that gets no clicks', () => {
  test('asks for full screen, and turns it on', async ($, on) => {
    const world = computer(on)
    world.answer = 'Yes, turn it on'
    await $.session.start(START)
    await $.ui.mount(window(false))
    expect(world.questions).toEqual([])

    await world.clock.advance(700)
    expect(world.questions).toEqual(['The Play button can only be clicked when Claude Code is in full screen. Turn on full screen?'])
    expect(world.commands).toEqual(['/tui fullscreen'])
  })

  for (const answer of ['No, leave it as it is', 'Something else', undefined]) {
    test(`asks only once, and says how from then on: ${answer ?? 'Escape'}`, async ($, on) => {
      const world = computer(on)
      world.answer = answer
      await $.session.start(START)
      const ui = await $.ui.mount(window(false))
      await world.clock.advance(7000)
      await $.session.start(START)
      await world.clock.advance(7000)

      expect(world.questions).toHaveLength(1)
      expect(world.commands).toEqual([])
      expect((await ui.find({ type: 'Text', text: /To click/ }))?.text).toBe(HINT)
    })
  }

  test('waits until nobody is typing', async ($, on) => {
    const world = computer(on)
    world.draft = 'Please look at'
    await $.session.start(START)
    const ui = await $.ui.mount(window(false))
    await world.clock.advance(7000)
    expect(world.questions).toEqual([])
    expect((await ui.find({ type: 'Text', text: /To click/ }))?.text).toBe(HINT)

    world.draft = ''
    await world.clock.advance(700)
    expect(world.questions).toHaveLength(1)
  })

  test("doesn't ask whoever has chosen it", async ($, on) => {
    const world = computer(on)
    world.settings = { tui: 'default' }
    await $.session.start(START)
    const ui = await $.ui.mount(window(false))
    await world.clock.advance(700)
    expect(world.questions).toEqual([])
    expect((await ui.find({ type: 'Text', text: /To click/ }))?.text).toBe(HINT)
  })

  test('leaves a screen reader alone', async ($, on) => {
    const world = computer(on)
    world.isScreenReader = true
    await $.session.start(START)
    const ui = await $.ui.mount(window(false))
    await world.clock.advance(700)
    expect(world.questions).toEqual([])
    expect(await ui.find({ type: 'Text', text: /To click/ })).toBeUndefined()
  })

  for (const isFullscreen of [true, undefined]) {
    test(`is not this one: ${isFullscreen ? 'it is in full screen' : 'nobody knows yet'}`, async ($, on) => {
      const world = computer(on)
      await $.session.start(START)
      const ui = await $.ui.mount(window(isFullscreen))
      await world.clock.advance(7000)
      expect(world.questions).toEqual([])
      expect(await ui.find({ type: 'Text', text: /To click/ })).toBeUndefined()
    })
  }
})
