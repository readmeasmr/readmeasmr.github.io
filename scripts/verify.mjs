import { strict as assert } from 'node:assert'
import { read } from './build.mjs'
import { statSync } from 'node:fs'
const { base, episodes } = read('show.json')
async function check(path, type, method = 'HEAD', range = false) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: range ? { Range: 'bytes=0-1' } : {},
  })
  assert.equal(response.status, range ? 206 : 200, path)
  assert.match(response.headers.get('content-type'), type)
  console.log(method, response.status, response.url)
  return response
}
await check(base, /text\/html/)
await check('cover.jpg', /image\/jpeg/)
if (episodes.length) {
  const feed = await check('feed.xml', /xml/, 'GET')
  assert.equal(
    await feed.text(),
    (await import('node:fs')).readFileSync('dist/feed.xml', 'utf8'),
  )
}
for (const e of [
  { url: 'rain.mp3', bytes: statSync('web/rain.mp3').size },
  ...episodes,
]) {
  const path = e.url || 'audio/' + (e.media || e.id) + '.mp3'
  const bytes =
    e.bytes || statSync('episodes/' + (e.media || e.id) + '.mp3').size
  const head = await check(path, /audio\/(mpeg|mp3)/)
  assert.equal(Number(head.headers.get('content-length')), bytes)
  const range = await check(path, /audio\/(mpeg|mp3)/, 'GET', true)
  assert.equal(range.headers.get('content-range'), 'bytes 0-1/' + bytes)
  assert.equal((await range.arrayBuffer()).byteLength, 2)
}
