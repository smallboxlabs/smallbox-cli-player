/** 1 is the voice's own speed. */
export type Speed = 1 | 1.25 | 1.5 | 1.75 | 2

export type Player = {
  state: 'quiet' | 'reading' | 'paused'
  /** What is read: Claude's last reply, or what the person selected. */
  what: 'reply' | 'selection'
  /** The text as it was found. `sentencesOf` cuts it the same way every time. */
  text: string
  /** The sentence that is being read, or the one it goes on from. */
  place: number
  /** Claude has written another reply since this one was started. */
  isNewer: boolean
  /** Why the voice stopped by itself, or nothing. */
  trouble: string
}

declare module 'claude-code' {
  interface PluginState {
    'smallbox-cli-player': { player: Player; speed: Speed; selected: string; isUnclickable: boolean }
  }
}
