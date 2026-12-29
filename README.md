<img src=".claude-plugin/icon.png" width="88" alt="">

# Smallbox CLI Player

**A Play button for Claude Code.** Click it, and your computer reads Claude's last reply aloud.

```
● The plan is ready. It fits on one page, and you can change it at any time.

[ ► Play ] [ 1x ]
────────────────────────────────────────────────────────────
❯
```

It is for everyone who would rather listen than read. It is free text to speech (TTS), right in your terminal.

## Install

Type this in Claude Code:

```
/plugin install smallbox-cli-player --marketplace smallboxlabs/smallbox-cli-player
```

Answer `y`, and choose where you want to have it. The buttons then stand right above the line where you type. If they don't, type `/reload-plugins`. An old Claude Code may not know plugins of this kind: `claude update` gets the new one.

## Use

| Button | What it does |
|---|---|
| ► Play | Reads Claude's last reply from the beginning. |
| Pause | Stops. After that, ► Go on starts again at the same sentence. |
| 1x | Changes between the normal speed and 1.5 times as fast. It remembers your choice. |
| ► Play selection | Reads only the text that you have selected with the mouse. |

You can go on working while it reads. When Claude has written a new reply, the voice isn't interrupted. A button offers you the new one.

**To click the buttons, Claude Code has to be in full screen.** Type `/tui fullscreen` for that. Without it, press Ctrl+X and then Tab, choose a button with the arrow keys, and press Enter. Play selection is only there in full screen.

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

`claude --plugin-dir .` starts Claude Code with your own version, and `claude plugin test .` runs the tests.

## Licence

[Apache 2.0](LICENSE). It is free, and anybody can use it, change it and share it.

Built by [Smallbox Labs](https://smallboxlabs.me/free-software). Claude and Claude Code are made by Anthropic, and this player is not.
