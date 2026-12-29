import { describe, expect, test } from 'claude-code/testing'

import { sentencesOf } from '../hooks/words'

const heard = (text: string) => sentencesOf(text)

describe('what one hears of a reply', () => {
  const cases: [string, string, string[]][] = [
    ['sentences come one by one', 'It works. Try it now! Is it loud enough? Yes.', ['It works.', 'Try it now!', 'Is it loud enough?', 'Yes.']],
    ['a paragraph over several lines is one paragraph', 'One sentence\nover two lines. And\nanother one.', ['One sentence over two lines.', 'And another one.']],
    ['bold, italic and struck text lose their signs', '**Yes, it _really_ works**, *mostly*. ~~No.~~', ['Yes, it really works, mostly.', 'No.']],
    ['bold text with a name in it', '**Open `README.md` first.** Then go on.', ['Open README.md first.', 'Then go on.']],
    ['a heading is a sentence of its own', '## What you get\nA button.', ['What you get', 'A button.']],
    ['points of a list', '- One\n- Two,\n  over two lines\n* [x] Three', ['One', 'Two, over two lines', 'Three']],
    ['numbers of a list stay', '1. Open it.\n2) Press Play.', ['1: Open it.', '2: Press Play.']],
    ['a quote', '> He said it.\n> Twice.', ['He said it.', 'Twice.']],
    ['a table is read row by row, without its frame', '| Film | State |\n|:---|---:|\n| The egg | on hold |', ['Film, State', 'The egg, on hold']],
    ['a table as it stands on the screen', '┌──────┬───────┐\n│ Film │ State │\n├──────┼───────┤\n│ Egg  │ hold  │\n└──────┴───────┘', ['Film, State', 'Egg, hold']],
    ['code is left out', 'Type this:\n```sh\nnpm run dev\n```\nThen wait.', ['Type this:', 'Then wait.']],
    ['code inside of longer marks', '````md\n```js\nlet a\n```\n````\nDone.', ['Done.']],
    ['code that never ends', 'Here:\n```\nlet a = 1', ['Here:']],
    ['short code in a sentence', 'Run `claude --continue`, or `git log | head -5`.', ['Run claude continue, or git log, head -5.']],
    ['a line across the page is nothing', 'One.\n\n---\n\n***\n\nTwo.', ['One.', 'Two.']],
    ['a link is its words', 'Read [the plan](docs/plan.md "The plan") and [`words.ts`](hooks/words.ts).', ['Read the plan and words.ts.']],
    ['a link with brackets in its address', 'See [Rose](https://en.wikipedia.org/wiki/Rose_(plant)) for more.', ['See Rose for more.']],
    ['a web address is not read', 'It is at https://www.github.com/someone/some_thing?tab=readme#top. Look there: <https://a.b/Rose_(plant)>!', ['It is at the link.', 'Look there: the link!']],
    ['an address without its beginning', 'See github.com/someone/something, node.js/deno and claude.ai.', ['See the link, node.js/deno and claude.ai.']],
    ['the way through a menu', 'Go to **File > Open Folder** and wait.', ['Go to File, Open Folder and wait.']],
    ['an address alone on its line is nothing', 'Here it is:\nfile:///C:/some/where/my%20notes.md\n- https://a.b/c?d=e\nGood.', ['Here it is:', 'Good.']],
    ['the address of a file in a sentence is its name', 'It is file:///C:/some/where/my%20notes.md now.', ['It is my notes.md now.']],
    ['a long way to a file is its name', 'It is in `C:\\some\\where\\map.md`, and in docs/first/README.md.', ['It is in map.md, and in README.md.']],
    ['a line in a file', 'See hooks/words.ts:42 for it.', ['See words.ts:42 for it.']],
    ['a slash between words is no way to a file', 'Windows/Mac/Linux and/or both, 24/7. Type /clear or `/config`.', ['Windows/Mac/Linux and/or both, 24/7.', 'Type /clear or /config.']],
    ['a name with lines below', 'The value is_ready and `turn_complete` changed.', ['The value is ready and turn complete changed.']],
    ['a sign that means something stays', '5 * 3 and 5*3 are the same. So a = b, 2 < 3, #4 and $5.', ['5 * 3 and 5*3 are the same.', 'So a = b, 2 < 3, #4 and $5.']],
    ['every other sign goes', '# ~5 minutes {a} [b] ^c^ $d a|b \\ = #', ['about 5 minutes a b c d a b']],
    ['numbers for computers go', 'Commits a990a9d2, 11cd8389 (8919955fe) and 0b0e7c1a-1111-2222-3333-44445555666f, in 20261229 lines.', ['Commits, and, in 20261229 lines.']],
    ['dashes and arrows are pauses', 'One \u2014 two\u2014three \u2013 four -> five \u2192 six - seven, well-known.', ['One, two, three, four, five, six, seven, well-known.']],
    ['small pictures are gone', '\u2705 Done \u{1f389}\u{1f468}\u200d\u{1f469}\u200d\u{1f467}!\n\n\u2605 Insight \u2500\u2500\u2500\u2500\n\n\u276f \u23bf \u2713 Ready', ['Done!', 'Insight', 'Ready']],
    ['short forms end no sentence', 'Use a voice, e.g. David, i.e. the usual one, vs. Zira. Good.', ['Use a voice, e.g. David, i.e. the usual one, vs. Zira.', 'Good.']],
    ['a number with a point is one number', 'It is 1.5 times as fast. Version 2.1.358 has it.', ['It is 1.5 times as fast.', 'Version 2.1.358 has it.']],
    ['quoted sentences', 'He said: "It works." "Nice!" Then he left.', ['He said: "It works."', '"Nice!"', 'Then he left.']],
    ['signs of a page', '<b>Bold</b> &amp; more<br>text &lt;here&gt; <!-- not this -->', ['Bold & more text here']],
    ['commands for a voice are no commands', 'A [[rate 300]] here.', ['A rate 300 here.']],
    ['other languages', 'Das geht. \u00dcbrigens: gut. \u4f60\u597d\u3002\u518d\u89c1\u3002', ['Das geht.', '\u00dcbrigens: gut.', '\u4f60\u597d\u3002', '\u518d\u89c1\u3002']],
    ['nothing to read', '\n---\n***\n\u2705\n', []],
  ]

  for (const [name, text, sentences] of cases) {
    test(name, () => {
      expect(heard(text)).toEqual(sentences)
    })
  }
})
