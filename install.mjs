#!/usr/bin/env node
// What `npx smallbox-cli-player` does: Claude Code gets the player, or its newest version when it has the player already.
// Claude Code does all of it with its own commands, and takes the player from this repository. So a new version of the
// player needs no new package at npm.
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const ID = 'smallbox-cli-player@smallbox-cli-player'
const INSTALL = 'plugin install smallbox-cli-player --marketplace smallboxlabs/smallbox-cli-player'

const say = (...lines) => console.log(lines.join('\n'))

/** Every line comes from this file, so a shell can read it. On Windows, Claude Code can be a file that only a shell starts. */
const run = (line) => {
  const { status, stdout, stderr } = spawnSync(line, { shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  return { ok: status === 0, out: stdout ?? '', said: `${stdout ?? ''}${stderr ?? ''}`.trim() }
}
const claude = (line) => run(`claude ${line}`)

const mustWork = ({ ok, said }) => {
  if (ok) return
  if (!run('git --version').ok) {
    say('', "That didn't work. Claude Code gets the player with git, and this terminal doesn't find git.", '', 'You can get it here: https://git-scm.com', 'Then open a new terminal, and type the same line again.')
  } else {
    say(
      '',
      "That didn't work. Claude Code said:",
      '',
      said,
      '',
      'An old Claude Code may not know plugins of this kind. This gets the new one: claude update',
      'If it still fails, please tell us: https://github.com/smallboxlabs/smallbox-cli-player/issues',
    )
  }
  process.exit(1)
}

/** The player, wherever it counts in this folder: only here, for everybody in this project, or for this person everywhere. */
const found = () => {
  try {
    const all = JSON.parse(claude('plugin list --json').out).filter((plugin) => plugin.id === ID)
    const isHere = ({ scope, projectPath }) => scope === 'user' || path.relative(projectPath, process.cwd()) === ''
    return ['local', 'project', 'user'].flatMap((scope) => all.filter((plugin) => plugin.scope === scope && isHere(plugin)))
  } catch {
    return []
  }
}

if (!claude('--version').ok) {
  say(
    "This terminal doesn't find Claude Code, and the player is a part of it.",
    '',
    'If you have Claude Code, open it and type this there:',
    '',
    `  /${INSTALL}`,
    '',
    "If you don't have it yet: https://claude.com/claude-code",
  )
  process.exit(1)
}

const before = found()
const isThere = before.length > 0
say(isThere ? 'Claude Code has the player already. Looking for a newer version ...' : 'Claude Code gets the player ...')

// Claude Code remembers the list that it takes a plugin from, even after the plugin is gone. So it reads that list again
// first. When it has never had the player, there is no list yet, and the installation brings it.
const list = claude('plugin marketplace update smallbox-cli-player')
if (isThere) mustWork(list)

for (const { scope } of before) mustWork(claude(`plugin update ${ID} --scope ${scope}`))
if (!isThere) mustWork(claude(INSTALL))
if (before.some((plugin) => !plugin.enabled)) mustWork(claude(`plugin enable ${ID}`))

const [was, is] = [before[0]?.version, found()[0]?.version]
say(
  '',
  !isThere ? 'Done. The Play button is in Claude Code.'
  : was === is ? `Done. You have the newest version already: ${is}.`
  : `Done. You have version ${is} now. Before, it was ${was}.`,
  '',
  'Start Claude Code, and the button stands right above the line where you type.',
  'If Claude Code is open already, type this there: /reload-plugins',
  'To click the button, Claude Code has to be in full screen: /tui fullscreen',
)
