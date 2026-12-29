import { describe, expect, test } from 'claude-code/testing'

import { voiceOf } from '../hooks/voice'

const SPEEDS = [1, 1.25, 1.5, 1.75, 2] as const

describe('the voice of each system', () => {
  const cases: [string, RegExp, (string | undefined)[]][] = [
    ['Windows_NT', /Rate = (\d+);/, ['0', '2', '3', '5', '6']],
    // Words a minute. At 1 the voice keeps its own.
    ['Darwin', /say -r (\d+)/, [undefined, '225', '270', '315', '360']],
    ['Linux', /--stdin -s (\d+)/, [undefined, '219', '263', '306', '350']],
  ]

  for (const [system, rate, expected] of cases) {
    test(`gets faster: ${system}`, () => {
      expect(SPEEDS.map(speed => voiceOf(system, speed).join(' ').match(rate)?.[1])).toEqual(expected)
    })
  }
})
