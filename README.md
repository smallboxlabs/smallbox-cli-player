<img src="https://raw.githubusercontent.com/smallboxlabs/smallbox-cli-player/main/.claude-plugin/icon.png" width="88" alt="">

# Smallbox CLI Player

**A Play button for Claude Code.** Click it, and your computer reads Claude's last reply aloud.

```
● The plan is ready. It fits on one page, and you can change it at any time.

[ ► Play ] [ 1.5x ]
────────────────────────────────────────────────────────────
❯
```

It is for everyone who would rather listen than read. It is free text to speech (TTS), right in your terminal.

## Install

Type this in your terminal:

```
npx smallbox-cli-player
```

The first time, npx asks whether it may fetch the installer. Then start Claude Code, and the buttons stand right above the line where you type.

If Claude Code is open already, you can type it there, with an exclamation mark in front: `! npx smallbox-cli-player`. After that, type `/reload-plugins`.

The same line gets you the newest version later on. `claude plugin uninstall smallbox-cli-player` takes the player away again.

When it doesn't work:

- **PowerShell says that running scripts is disabled.** Type `npx.cmd` instead of `npx`.
- **There is no npx.** It comes with [Node](https://nodejs.org). Without Node, type this in Claude Code: `/plugin install smallbox-cli-player --marketplace smallboxlabs/smallbox-cli-player`
- **The buttons don't show up.** Your Claude Code may be too old for them. `claude update` gets the new one.
- **A click does nothing.** Claude Code isn't in full screen. Type `/tui fullscreen`, once. It remembers that.

## Use

| Button | What it does |
|---|---|
| ► Play | Reads Claude's last reply from the beginning. |
| Pause | Stops. After that, ► Go on starts again at the same sentence. |
| 1.5x | The speed. Each click is one step faster: 1x, 1.25x, 1.5x, 1.75x, 2x, and then 1x again. It remembers your choice. |
| ► Play selection | Reads only the text that you have selected with the mouse. |

You can go on working while it reads. When Claude has written a new reply, the voice isn't interrupted. A button offers you the new one.

**To click the buttons, Claude Code has to be in full screen.** If yours isn't, the player asks you once whether it may turn it on. After a yes it stays on, and `/tui default` takes you back. After a no you still have the keyboard: press Ctrl+X and then Tab, choose a button with the arrow keys, and press Enter. Play selection is only there in full screen.

Wait a moment between two clicks on the same button. To Claude Code, two quick ones are a double-click, and it only counts the first.

## What you hear

You hear sentences. What is made only for the eye is left out:

- A link is read as its words, a file as its name, and a table row by row.
- Code and addresses are not read.
- Nor are stars, frames, small pictures, and the long numbers that only a computer needs.

## The voice

It is the voice that your computer already has. It costs nothing, it needs no account and no API key, and nothing that you listen to leaves your computer.

- **Windows:** made and tested on Windows 11, with Claude Code 2.1.358.
- **Mac and Linux:** it should work, but nobody has tried it yet. Linux needs `espeak-ng`, a small free program. If you try it, please [tell us how it went](https://github.com/smallboxlabs/smallbox-cli-player/issues).

## Change it

- `hooks/register.tsx` has the buttons.
- `hooks/words.ts` makes sentences out of a reply.
- `hooks/voice.ts` starts the voice.
- `install.mjs` is what `npx smallbox-cli-player` runs. npm has nothing but this file, because Claude Code gets the player from here.

`claude --plugin-dir .` starts Claude Code with your own version, and `npm test` runs the tests.

## Licence

[Apache 2.0](LICENSE). It is free, and anybody can use it, change it and share it.

Built by [Smallbox Labs](https://smallboxlabs.me/free-software). Claude and Claude Code are made by Anthropic, and this player is not.
