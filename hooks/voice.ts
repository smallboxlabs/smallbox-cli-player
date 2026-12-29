import type { Speed } from '../types'

// The voice that comes with the computer. Each program here gets one sentence
// on each line, and writes the number of a line just before it reads it. That
// number is how the player knows its place.

/** The program that reads aloud on this system, with its arguments. */
export function voiceOf(system: string, speed: Speed): readonly string[] {
  if (system === 'Windows_NT') {
    return ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', windows(speed)]
  }

  return ['sh', '-c', system === 'Darwin' ? mac(speed) : linux(speed)]
}

// Windows counts speed from -10 to 10. Measured: 3 is 1.46 times as fast as 0.
const windows = (speed: Speed) =>
  [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Speech',
    '$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    `$voice.Rate = ${speed === 1 ? 0 : 3}`,
    '$text = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding $false))',
    '$n = 0',
    'while ($null -ne ($line = $text.ReadLine())) { [Console]::Out.WriteLine($n); $voice.Speak($line); $n++ }',
  ].join('; ')

// On a Mac and on Linux speed is words a minute. At 1 the voice keeps its own.
const mac = (speed: Speed) => lines(`say${speed === 1 ? '' : ' -r 270'}`)

const linux = (speed: Speed) =>
  [
    'voice=$(command -v espeak-ng || command -v espeak)',
    '|| { echo "it needs espeak-ng, a small free program" >&2; exit 1; };',
    lines(`"$voice" --stdin${speed === 1 ? '' : ' -s 262'}`),
  ].join(' ')

const lines = (voice: string) =>
  `n=0; while IFS= read -r line; do echo "$n"; printf '%s\\n' "$line" | ${voice} || exit 1; n=$((n+1)); done`
