# Smallbox CLI Player

A Play button for Claude Code. It reads Claude's last reply aloud, with the voice that the computer already has. [The README](README.md) says what it does.

## What matters

- **It works, every time.** The buttons say what is true: there is no Pause when nothing is being read.
- **It stays small.** One row, one voice, one button for the speed. A new button needs a good reason.
- **It reads what one can listen to.** Whatever is made only for the eye is left out.
- **Plain words** in everything that a person reads here, and no long dashes.
- **Nothing leaves the computer.** No service, no key, no account.
- **Everybody can read this repository.** No names of people or of other projects, and no paths from anybody's computer.

## How it works

It is a plugin for Claude Code with one module of hooks, `hooks/register.tsx`.

1. A click asks Claude Code for the last thing that Claude wrote.
2. `hooks/words.ts` turns it into sentences.
3. `hooks/voice.ts` names the program that speaks on this system. It gets one sentence on each line, and writes the number of a sentence just before it reads it. So the player knows its place.
4. Pause ends that program. Go on starts it again at the same sentence, and so does a change of speed.

To Claude Code, a second click within half a second is a double-click: it presses nothing, and selects the word on the button. So the player leaves its own words out of what it offers to read.

Claude Code gets the clicks only in full screen, and not everybody has that from the start. So in any other window the player asks, once and never again, whether it may turn it on (`offerFullScreen`). It waits until nobody is typing. After a no, its row says how.

`install.mjs` is what `npx smallbox-cli-player` runs, and all that the package at npm has. Claude Code gets the player from this repository. So a new version needs a higher number in `.claude-plugin/plugin.json`, or nobody gets it, and npm needs a new package only when the installer or the README changes.

What the buttons show is kept in `$.state` (`types/index.d.ts`). It stays when the plugin is loaded again. The voice does not, so the player is paused then.

## Check a change

- `claude plugin validate .` reads the plugin the way Claude Code will.
- `npm test` runs the tests: `claude plugin test .` for the player, and Node for the installer. None of them makes a sound, and none of them installs anything.
- Then try it in a real window: `claude --plugin-dir .`
