import {
  readFileSync,
  existsSync,
  createReadStream,
  statSync,
  mkdirSync,
  writeFileSync,
  unlinkSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { resolve, extname } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { strict as assert } from 'node:assert'
import { installVoice } from './voice-assets.mjs'
import { publishDraft } from './publish.mjs'
const address = '127.0.0.1:8291'
const origin = 'http://' + address
// The studio pushes from an isolated checkout. Remember its catalog across
// restarts until the local checkout catches up. The remote is checked again on push.
const local = readFileSync('show.json', 'utf8')
const lastRelease = 'tmp/studio-release.json'
let current = JSON.parse(local)
if (existsSync(lastRelease)) {
  const saved = JSON.parse(readFileSync(lastRelease, 'utf8'))
  if (saved.local === local) current = saved.current
}
const drafts = new Map()
const first = readFileSync('README.md', 'utf8')
  .split('## Project links')[0]
  .split('## Getting started')[1]
const script =
  'Good evening. I’m Justin Bowen. Tonight we’re reading our own README dot M D.\n\nGetting started.' +
  first.replace(/^#+ /gm, '').trimEnd() +
  '\n\nEnd of file.\n\nGood night.'
const files = new Map(
  [
    'index.html',
    'room.mjs',
    'room.css',
    'review.mjs',
    'alignment.mjs',
    'voice.mjs',
    'processor.js',
    'trailer.md',
  ].map((name) => ['/' + name, 'studio/' + name]),
)
files.set('/', 'studio/index.html')
files.set('/moon.svg', 'web/moon.svg')
files.set('/vosk.js', 'tmp/voice/vosk.js')
files.set('/english-0.15.tar.gz', 'tmp/voice/english-0.15.tar.gz')
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.md': 'text/plain',
  '.svg': 'image/svg+xml',
  '.gz': 'application/gzip',
  '.mp3': 'audio/mpeg',
}
function json(res, code, value) {
  res.writeHead(code, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(value))
}
function serveFile(req, res, file) {
  if (!file || !existsSync(file))
    return json(res, 404, { error: 'Unavailable' })
  const size = statSync(file).size
  const headers = {
    'Content-Type': types[extname(file)],
    'Accept-Ranges': 'bytes',
  }
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = range ? Number(range[1]) : 0,
    end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  if (start > end) return json(res, 416, { error: 'Invalid range' })
  if (range)
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
  headers['Content-Length'] = end - start + 1
  res.writeHead(range ? 206 : 200, headers)
  if (req.method === 'HEAD') return res.end()
  createReadStream(file, { start, end })
    .on('error', () => res.destroy())
    .pipe(res)
}
async function prepare(req, url) {
  const field = (name) => (url.searchParams.get(name) || '').trim()
  const id = field('id'),
    title = field('title'),
    description = field('description'),
    type = field('type')
  assert(
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && id.length <= 60,
    'Use a lowercase ID with optional hyphens.',
  )
  assert(
    title &&
      description &&
      title.length <= 120 &&
      description.length <= 1400 &&
      ['full', 'trailer', 'bonus'].includes(type),
    'Check the episode details.',
  )
  const length = Number(req.headers['content-length'])
  const processing = field('processing') || 'level'
  assert(['clean', 'level'].includes(processing), 'Unknown processing mode.')
  if (processing === 'clean')
    assert(length >= 44100 * 2, 'Record at least one second for cleanup.')
  assert(
    length > 0 && length < 550000000 && length % 2 === 0,
    'Invalid length. Use a shorter take.',
  )
  const token = randomUUID(),
    dir = resolve('tmp/masters', token)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const raw = dir + '/input.pcm'
  const cleaned = dir + '/clean.pcm'
  try {
    const { createWriteStream } = await import('node:fs')
    await pipeline(req, createWriteStream(raw, { flags: 'wx' }))
    if (processing === 'clean') {
      const python = resolve('tmp/audio-env/bin/python')
      assert(
        existsSync(python),
        'Install the optional cleanup environment in docs/production.md or choose Level only.',
      )
      try {
        execFileSync(python, [resolve('scripts/cleanup.py'), raw, cleaned], {
          stdio: 'pipe',
        })
      } catch {
        assert.fail(
          'Cleanup failed. Check the local audio environment or choose Level only.',
        )
      }
    }
    writeFileSync(
      dir + '/show.json',
      JSON.stringify({ ...current, episodes: [] }),
    )
    execFileSync(
      process.execPath,
      [
        resolve('scripts/prepare.mjs'),
        id,
        processing === 'clean' ? cleaned : raw,
        title,
        description,
        type,
      ],
      { cwd: dir, stdio: 'pipe' },
    )
    const episode = JSON.parse(readFileSync(dir + '/show.json')).episodes[0]
    const old = current.episodes.find((e) => e.id === id)
    drafts.set(token, {
      ...episode,
      file: dir + '/episodes/' + id + '.mp3',
      token,
      previous: JSON.stringify(old),
    })
    files.set('/draft/' + token + '.mp3', drafts.get(token).file)
    return { token, seconds: episode.seconds, title, id, replace: !!old }
  } finally {
    if (existsSync(raw)) unlinkSync(raw)
    if (existsSync(cleaned)) unlinkSync(cleaned)
  }
}
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  // The local Vosk worker uses Emscripten runtime code generation.
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-eval'; connect-src 'self' data: blob:; worker-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  )
  if (req.headers.host !== address)
    return json(res, 403, { error: 'Local only' })
  const url = new URL(origin + req.url)
  if (['GET', 'HEAD'].includes(req.method)) {
    if (url.pathname === '/first.md') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      return res.end(script)
    }
    return serveFile(req, res, files.get(url.pathname))
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    req.headers['x-studio'] !== 'local'
  )
    return json(res, 403, { error: 'Open the local studio.' })
  try {
    if (url.pathname === '/prepare')
      return json(res, 200, await prepare(req, url))
    if (url.pathname === '/publish') {
      assert(Number(req.headers['content-length']) === 36, 'Invalid preview')
      let token = ''
      for await (const data of req) token += data
      const draft = drafts.get(token)
      assert(draft, 'Prepare this take again before publishing.')
      current = publishDraft(draft)
      drafts.delete(token)
      try {
        writeFileSync(lastRelease, JSON.stringify({ local, current }))
      } catch {
        console.warn('Published. Pull main before restarting the studio.')
      }
      return json(res, 200, { ok: true })
    }
    json(res, 404, { error: 'Unknown operation' })
  } catch (err) {
    console.error(err.message.slice(0, 140))
    json(res, 400, {
      error:
        err.code === 'ERR_ASSERTION'
          ? err.message
          : url.pathname === '/publish'
            ? 'Push failed. Check GitHub access and repository status.'
            : 'Could not encode the take. Check FFmpeg and the recording.',
    })
  }
})
server.listen(8291, '127.0.0.1', () =>
  console.log('Open ' + origin + '/ to record. Control-C stops the studio.'),
)
try {
  installVoice()
} catch (e) {
  console.warn(
    'Voice model unavailable. Restart with internet access.',
    e.message,
  )
}
