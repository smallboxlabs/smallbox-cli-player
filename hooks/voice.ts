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

// Windows counts speed from -10 to 10. Measured with two voices: 2 is 1.28 times as fast as 0, 3 is 1.44, 5 is 1.79, and 6 is 2.
const RATE: Record<Speed, number> = { 1: 0, 1.25: 2, 1.5: 3, 1.75: 5, 2: 6 }

const windows = (speed: Speed) =>
  [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Speech',
    '$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    `$voice.Rate = ${RATE[speed]}`,
    '$text = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding $false))',
    '$n = 0',
    'while ($null -ne ($line = $text.ReadLine())) { [Console]::Out.WriteLine($n); $voice.Speak($line); $n++ }',
  ].join('; ')

// On a Mac and on Linux speed is words a minute. At 1 the voice keeps its own.
const mac = (speed: Speed) => lines(`say${speed === 1 ? '' : ` -r ${Math.round(180 * speed)}`}`)

const linux = (speed: Speed) =>
  [
    'voice=$(command -v espeak-ng || command -v espeak)',
    '|| { echo "it needs espeak-ng, a small free program" >&2; exit 1; };',
    lines(`"$voice" --stdin${speed === 1 ? '' : ` -s ${Math.round(175 * speed)}`}`),
  ].join(' ')

const lines = (voice: string) =>
  `n=0; while IFS= read -r line; do echo "$n"; printf '%s\\n' "$line" | ${voice} || exit 1; n=$((n+1)); done`
