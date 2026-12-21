import { publishDraft } from './publish.mjs'
import { build, read } from './build.mjs'
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
  mkdirSync,
} from 'node:fs'
import { resolve } from 'node:path'
const root = process.cwd()
const dir = mkdtempSync(resolve('tmp/release-test-'))
const git = (...args) =>
  execFileSync('git', args, { cwd: dir, stdio: 'pipe', encoding: 'utf8' })
try {
  git('init', '-b', 'main')
  const show = { ...read('show.json'), episodes: [] }
  writeFileSync(dir + '/show.json', JSON.stringify(show))
  git('add', 'show.json')
  git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.org',
    'commit',
    '-m',
    'fixture',
  )
  git('clone', '--bare', '.', dir + '/test.git')
  const draft = {
    id: 'welcome',
    title: 'Test',
    description: 'Test description',
    file: resolve('web/rain.mp3'),
    type: 'trailer',
    seconds: 120,
    token: 'test-one',
  }
  const first = publishDraft(draft, dir + '/test.git')
  assert.throws(() => publishDraft(draft, dir + '/test.git'), /changed/)
  const updated = publishDraft(
    {
      ...draft,
      token: 'test-two',
      previous: JSON.stringify(first.episodes[0]),
    },
    dir + '/test.git',
  )
  assert.equal(updated.episodes.length, 1)
  assert.equal(updated.episodes[0].date, first.episodes[0].date)
  git('clone', 'test.git', 'check')
  mkdirSync(dir + '/check/web')
  copyFileSync('web/index.html', dir + '/check/web/index.html')
  process.chdir(dir + '/check')
  build(read('show.json'), 'dist')
  const feed = readFileSync('dist/feed.xml', 'utf8')
  assert.match(feed, /readmeasmr.com\/welcome<\/guid>/)
  assert.deepEqual(
    readFileSync('dist/audio/welcome.mp3'),
    readFileSync(draft.file),
  )
  assert.match(feed, /audio\/welcome-test-two.mp3/)
  assert.equal((feed.match(/<item>/g) || []).length, 1)
  assert.deepEqual(
    readFileSync('dist/audio/welcome-test-two.mp3'),
    readFileSync(draft.file),
  )
  console.log(
    'Passed isolated publication, stale preview rejection and replacement RSS checks',
  )
} finally {
  process.chdir(root)
  rmSync(dir, { recursive: true, force: true })
}
