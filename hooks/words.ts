// From what Claude wrote to what a voice can read. Much in a reply is made for the
// eye: stars, bars, frames, code, long addresses. All of that is left out here, and
// what stays is a list of sentences.

/** The sentences of a reply, or of a piece of the screen, in the order they are read. */
export function sentencesOf(text: string): string[] {
  return blocksOf(text)
    .flatMap(block => split(spoken(block)))
    .filter(sentence => /[\p{L}\p{N}]/u.test(sentence))
}

/** One string for each paragraph, heading, point of a list and row of a table. */
function blocksOf(text: string): string[] {
  const blocks: string[] = []
  let fence = ''
  // Whether the next line still belongs to the block before it.
  let isFlowing = false

  const add = (block: string, flows = false) => {
    blocks.push(block)
    isFlowing = flows
  }

  for (const raw of text.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const line = raw.trim().replace(/^(?:>\s?)+/, '')
    const mark = /^(`{3,}|~{3,})(?!.*\1)/.exec(line)?.[1] ?? ''

    if (fence !== '') {
      if (mark.startsWith(fence) && line === mark) fence = ''
      continue
    }

    if (mark !== '') {
      fence = mark
      isFlowing = false
      continue
    }

    // Nothing at all, a line across the page, the frame of a table, or only an address.
    if (/^[\s=|:*_\-\u2500-\u257f]*$|^(?:[-*+\u2022]\s+|\d{1,3}[.)]\s+)?<?(?:https?|file):\/\/\S+$/i.test(line)) {
      isFlowing = false
      continue
    }

    const heading = /^#{1,6}\s+(.*?)\s*#*$/.exec(line)
    const point = /^[-*+\u2022\u25cf\u25e6\u25aa]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line)
    const numbered = /^(\d{1,3})[.)]\s+(.*)$/.exec(line)

    if (heading) add(heading[1] ?? '')
    else if (/^[|\u2502]/.test(line)) add(cellsOf(line).join(', '))
    else if (point) add(point[1] ?? '', true)
    else if (numbered) add(`${numbered[1]}: ${numbered[2]}`, true)
    else if (isFlowing) blocks.push(`${blocks.pop()} ${line}`)
    else add(line, true)
  }

  return blocks
}

const cellsOf = (row: string) =>
  row
    .split(/(?<!\\)[|\u2502]/)
    .map(cell => cell.trim())
    .filter(cell => cell !== '')

/** One block as somebody would read it to a friend. */
function spoken(block: string): string {
  return block
    .replace(/!?\[([^[\]]*)\]\((?:[^()\s]|\([^()\s]*\))*(?:\s+"[^"]*")?\)/g, '$1')
    .replace(WEB_ADDRESS, 'the link')
    .split(/(`+[^`]+`+)/)
    .map((part, i) => (i % 2 === 1 ? named(part.replace(/`/g, ''), true) : prose(part)))
    .join('')
    .replace(NUMBERS_FOR_COMPUTERS, '')
    .replace(/\s\|\s|\s>\s(?!\d)/g, ', ')
    .replace(/~(?=\d)/g, 'about ')
    .replace(SIGNS, (sign, gone?: string) => (gone === undefined ? sign : ' '))
    .replace(/\(\s*\)/g, ' ')
    .replace(/(?:\s*,){2,}/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/ (?=[.,;:!?)](?:\W|$))|(?<=\() /g, '')
    .trim()
}

const WEB_ADDRESS =
  /<?\b(?:https?:\/\/|(?:[\w-]+\.)+(?:com|org|net|io|me|dev|app|ai|be)\/)(?:[^\s<>()[\]`]|\([^\s()`]*\))*(?:[^\s<>()[\]`.,;:!?'"*_]|\([^\s()`]*\))>?/gi

/** The marks of a commit, of a session, of a key. */
const NUMBERS_FOR_COMPUTERS =
  /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,}\b|\b(?=[a-z]*\d)(?=\d*[a-z])[0-9a-z]{20,}\b/gi

/** A sign that means something stays, as in 5 * 3, a = b and #4. The group has all that goes. */
const SIGNS =
  /(?<=\d)\*(?=\d)|(?<=[\p{L}\p{N})] )(?:[<>]=?(?= \d)|[*=](?= [\p{L}\p{N}(-]))|#(?=\d)|([`*_#|\\<>{}[\]=~^\u200d\ufe0f\u20e3\u2190-\u21ff\u2300-\u245f\u2500-\u2bff\ue000-\uf8ff]|\$(?!\d)|(?<!\S)--?(?=\p{L})|[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}])/gu

function prose(part: string): string {
  const plain = part
    .replace(/<\/?[a-z][^<>]*>/gi, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

  return named(plain, false)
    .replace(/\*\*|~~/g, '')
    .replace(/(?<![\w)])[*_]+(?=\S)|(?<=\S)[*_]+(?![\w(])/g, '')
    .replace(/\\(?=[\\`*_{}[\]()#+\-.!|>~])/g, '')
    .replace(/\s*(?:\u2192|\u21d2|=>|->)\s*|\s*\u2014\s*|\s+(?:\u2013|--?)\s+/g, ', ')
}

/** A long way to a file becomes the file's name. */
const named = (part: string, isCode: boolean) =>
  part.replace(/[^\s"'<>|(),;]*[\\/][^\s"'<>|(),;]*/g, way => {
    const [, address = '', end = ''] = /^(.*?)([.:!?*_]*)$/.exec(way) ?? []
    const names = address.split(/[\\/]+/).filter(name => name !== '')
    if (/^file:/i.test(address)) return `${decoded(names.at(-1) ?? '')}${end}`

    const isFile = /\.[a-z][a-z0-9]{0,7}(?::\d+)*$/i.test(names.at(-1) ?? '')
    const isRooted = /^[*_]*(?:[a-z]:|~|\.{1,2})?[\\/]/i.test(address)

    return names.length > 1 && (isFile || isRooted || (isCode && names.length > 2))
      ? `${names.at(-1)}${end}`
      : way
  })

function decoded(name: string): string {
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

const SHORTENED = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|approx|mr|mrs|ms|dr|prof|fig|\p{L})\.$/iu

/** A block cut where a sentence ends. */
function split(block: string): string[] {
  const sentences: string[] = []

  for (const part of block.split(/(?<=[.!?\u2026]["'\u201d\u2019)\]]*)\s+(?=["'\u201c\u2018([]*[\p{Lu}\p{Lo}\p{N}])|(?<=[\u3002\uff01\uff1f])/u)) {
    const before = sentences.at(-1)

    if (before !== undefined && SHORTENED.test(before)) sentences[sentences.length - 1] = `${before} ${part}`
    else sentences.push(part)
  }

  return sentences
}
