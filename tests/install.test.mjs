// What `npx smallbox-cli-player` does, beside a small Claude Code of our own that has no player to give: npm test
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, test } from 'node:test'

const ID = 'smallbox-cli-player@smallbox-cli-player'
const places = []
after(() => places.forEach(place => rmSync(place, { recursive: true, force: true })))

// It remembers the list of a marketplace, as the real one does, until somebody updates that list.
function claudeCode(ID, NEWEST, breaks, file, { readFileSync, writeFileSync }) {
  const { list, plugins } = JSON.parse(readFileSync(file, 'utf8'))
  const line = process.argv.slice(2).join(' '), scope = /--scope (\w+)/.exec(line)?.[1] ?? 'user'
  const keep = now => writeFileSync(file, JSON.stringify({ list, plugins, ...now }))
  const fail = why => { console.error(why); process.exit(1) }
  const isHere = one => one.id === ID && one.scope === scope && (scope === 'user' || one.projectPath === process.cwd())

  if (line === '--version') console.log('1.2.3 (Claude Code)')
  else if (line === 'plugin list --json') console.log(JSON.stringify(plugins))
  else if (breaks) fail('no such option')
  else if (line === 'plugin marketplace update smallbox-cli-player') list ? keep({ list: NEWEST }) : fail('Marketplace not found')
  else if (line === 'plugin install smallbox-cli-player --marketplace smallboxlabs/smallbox-cli-player') {
    keep({ list: list ?? NEWEST, plugins: [...plugins, { id: ID, scope, version: list ?? NEWEST, enabled: true }] })
  } else if (line.startsWith(`plugin update ${ID}`)) {
    if (!plugins.some(isHere)) fail(`not installed at scope ${scope}`)
    keep({ plugins: plugins.map(one => (isHere(one) ? { ...one, version: list } : one)) })
  } else if (line === `plugin enable ${ID}`) keep({ plugins: plugins.map(one => (one.id === ID ? { ...one, enabled: true } : one)) })
  else fail(`unknown: ${line}`)
}

/** `list` is the version in the list that Claude Code remembers, and `has` is where it has the player already. */
function install({ list, has = () => [], claude = 'works', hasGit = true } = {}) {
  const place = realpathSync(mkdtempSync(path.join(tmpdir(), 'player install ')))
  places.push(place)
  const at = name => path.join(place, name)
  const here = at('project')
  mkdirSync(here)
  const another = { id: 'another@one', scope: 'user', version: '9', enabled: true }
  writeFileSync(at('state.json'), JSON.stringify({ list, plugins: [another, ...has(here).map(one => ({ id: ID, enabled: true, ...one }))] }))
  writeFileSync(at('claude.mjs'), `import * as fs from 'node:fs'
    (${claudeCode})(${JSON.stringify(ID)}, '0.2.0', ${claude === 'breaks'}, ${JSON.stringify(at('state.json'))}, fs)`)
  writeFileSync(at('git.mjs'), "console.log('git version 1.2.3')")
  for (const program of [claude !== 'missing' && 'claude', hasGit && 'git'].filter(Boolean)) {
    writeFileSync(at(`${program}.cmd`), `@"${process.execPath}" "%~dp0${program}.mjs" %*\r\n`)
    writeFileSync(at(program), `#!/bin/sh\nexec "${process.execPath}" "${at(`${program}.mjs`)}" "$@"\n`)
    chmodSync(at(program), 0o755)
  }

  const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(import.meta.dirname, '..', 'install.mjs')], {
    cwd: here,
    encoding: 'utf8',
    env: { ...process.env, PATH: place },
  })
  assert.equal(stderr, '')
  const { plugins } = JSON.parse(readFileSync(at('state.json'), 'utf8'))
  assert.deepEqual(plugins[0], another)
  return { status, stdout, now: plugins.slice(1).map(({ scope, version, enabled }) => `${scope} ${version}${enabled ? '' : ' off'}`) }
}

describe('npx smallbox-cli-player', () => {
  test('puts the player into Claude Code', () => {
    const { status, stdout, now } = install()
    assert.deepEqual(now, ['user 0.2.0'])
    assert.match(stdout, /The Play button is in Claude Code\./)
    assert.match(stdout, /\/reload-plugins/)
    // The player itself asks for full screen, so nobody has to type anything for it.
    assert.doesNotMatch(stdout, /full screen/)
    assert.equal(status, 0)
  })

  test('gets the newest one too when the player was there before and has been removed', () => {
    assert.deepEqual(install({ list: '0.1.0' }).now, ['user 0.2.0'])
  })

  test('gets the newer version when it is there already', () => {
    const { status, stdout, now } = install({ list: '0.1.0', has: () => [{ scope: 'user', version: '0.1.0' }] })
    assert.deepEqual(now, ['user 0.2.0'])
    assert.match(stdout, /You have version 0\.2\.0 now\. Before, it was 0\.1\.0\./)
    assert.equal(status, 0)
  })

  test('says so when there is nothing newer', () => {
    const { status, stdout } = install({ list: '0.2.0', has: () => [{ scope: 'user', version: '0.2.0' }] })
    assert.match(stdout, /You have the newest version already: 0\.2\.0\./)
    assert.equal(status, 0)
  })

  test('switches it on again', () => {
    assert.deepEqual(install({ list: '0.2.0', has: () => [{ scope: 'user', version: '0.2.0', enabled: false }] }).now, ['user 0.2.0'])
  })

  test('gets the newer version for a project that has it for itself', () => {
    const inThisProject = projectPath => ({ scope: 'project', version: '0.1.0', projectPath })
    assert.deepEqual(install({ list: '0.1.0', has: here => [inThisProject(here)] }).now, ['project 0.2.0'])
    assert.deepEqual(install({ list: '0.1.0', has: here => [inThisProject(here), { scope: 'user', version: '0.1.0' }] }).now, ['project 0.2.0', 'user 0.2.0'])
  })

  test('leaves the player of another project as it is', () => {
    const { stdout, now } = install({ list: '0.1.0', has: here => [{ scope: 'project', version: '0.1.0', projectPath: `${here}-another` }] })
    assert.deepEqual(now, ['project 0.1.0', 'user 0.2.0'])
    assert.match(stdout, /The Play button is in Claude Code\./)
  })

  test("says what Claude Code said when it doesn't work", () => {
    for (const has of [() => [], () => [{ scope: 'user', version: '0.1.0' }]]) {
      const { status, stdout } = install({ list: '0.1.0', has, claude: 'breaks' })
      assert.match(stdout, /no such option/)
      assert.match(stdout, /claude update/)
      assert.doesNotMatch(stdout, /Done\./)
      assert.equal(status, 1)
    }
  })

  test('says that git is missing, when that is why', () => {
    const { status, stdout } = install({ claude: 'breaks', hasGit: false })
    assert.match(stdout, /https:\/\/git-scm\.com/)
    assert.doesNotMatch(stdout, /claude update|no such option|Done\./)
    assert.equal(status, 1)
    assert.equal(install({ hasGit: false }).status, 0)
  })

  test('says what to do when there is no Claude Code', () => {
    const { status, stdout, now } = install({ claude: 'missing' })
    assert.match(stdout, /\/plugin install smallbox-cli-player --marketplace smallboxlabs\/smallbox-cli-player/)
    assert.deepEqual(now, [])
    assert.equal(status, 1)
  })
})
