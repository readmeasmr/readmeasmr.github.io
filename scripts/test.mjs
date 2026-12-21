import { build, read } from './build.mjs'
import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const out = 'tmp/test-site'
const show = { ...read('show.json'), episodes: [], ownerEmail: '' }
const html = () => readFileSync(out + '/index.html', 'utf8')
build(show, out)
assert(!existsSync(out + '/feed.xml') && !html().includes('feed.xml'))
assert(!html().includes('{{'))
const sample = {
  id: 'test',
  title: 'Sleep & sound',
  type: 'trailer',
  date: '2026-01-12T00:00:00Z',
  seconds: 75,
  url: 'https://example.org/a.mp3?a=1&b=2',
  bytes: 1024,
  description: 'A < B',
}
show.episodes = [sample]
assert.throws(() => build(show, out), /contact/)
show.ownerEmail = 'example@example.org'
build(show, out)
assert(html().includes('feed.xml') && html().includes('Sleep &amp; sound'))
execFileSync('python3', [
  '-c',
  `
from xml.etree import ElementTree
root=ElementTree.parse('tmp/test-site/feed.xml')
item=root.find('channel/item')
assert item.findtext('title')=='Sleep & sound'
assert item.findtext('description')=='A < B'
assert item.find('enclosure').attrib == dict(url='https://example.org/a.mp3?a=1&b=2',length='1024',type='audio/mpeg')
assert item.findtext('guid')=='readmeasmr.com/test'
`,
])
show.episodes.push({ ...sample, id: 'second' })
assert.throws(() => build(show, out))
show.episodes = []
build(show, out)
assert(!existsSync(out + '/feed.xml'))
console.log('Passed prelaunch, release, XML, duplicates and rollback checks')
const { mkdirSync, copyFileSync } = await import('node:fs')
const root = process.cwd()
mkdirSync('tmp/fixture/episodes', { recursive: true })
copyFileSync('web/rain.mp3', 'tmp/fixture/episodes/test.mp3')
mkdirSync('tmp/fixture/web', { recursive: true })
copyFileSync('web/index.html', 'tmp/fixture/web/index.html')
process.chdir('tmp/fixture')
show.episodes = [{ ...sample, url: undefined, bytes: undefined }]
build(show, 'dist')
assert.deepEqual(
  readFileSync('dist/audio/test.mp3'),
  readFileSync('episodes/test.mp3'),
)
process.chdir(root)
console.log('Passed local MP3 publishing check')
