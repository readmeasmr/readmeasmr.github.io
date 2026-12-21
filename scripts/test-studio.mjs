import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { strict as assert } from 'node:assert'
import { tracker, words } from '../studio/alignment.mjs'
const script = readFileSync('studio/room.mjs', 'utf8').replace(
  /^import .*$/gm,
  '',
)
const elements = new Map()
const get = (key) => {
  if (!elements.has(key))
    elements.set(key, { pause() {}, setAttribute() {}, value: 'trailer' })
  return elements.get(key)
}
let released = false,
  take
class Recorder {
  start() {
    this.state = 'recording'
  }
  pause() {
    this.state = 'paused'
  }
  resume() {
    this.start()
  }
  stop() {
    this.ondataavailable({ data: new Blob(['sample'], { type: 'audio/webm' }) })
    this.onstop()
  }
}
runInNewContext(script, {
  document: { querySelector: get },
  window: {},
  URL,
  Blob,
  MediaRecorder: Recorder,
  performance,
  navigator: {
    mediaDevices: {
      getUserMedia: async () => ({
        getTracks: () => [
          {
            stop() {
              released = true
            },
          },
        ],
      }),
    },
  },
  setInterval,
  clearInterval,
  fetch: async () => ({ text: async () => 'Ready' }),
  render: () => () => {},
  hasUnsaved: () => false,
  review: (blob, name) => {
    take = { blob, name }
  },
})
await get('#record').onclick()
assert.equal(get('#status').textContent, 'Recording locally.')
get('#pause').onclick()
assert.equal(get('#pause').textContent, 'Resume')
get('#pause').onclick()
get('#stop').onclick()
assert(released)
assert.match(take.name, /^trailer-\d+.webm$/)
assert.equal(take.blob.size, 6)
const tokens = words(readFileSync('studio/trailer.md', 'utf8')).map((m) => m[0])
const follow = tracker(tokens)
assert.equal(follow("hi i'm justin bowman", true), 2)
assert.equal(follow('welcome to read me'), 7)
assert.equal(follow(''), null)
assert.equal(follow('tonight you can close all those tabs', true), 18)
assert.equal(follow('these days i assume', true), null)
assert.equal(
  follow('the installation instructions', true),
  tokens.indexOf('instructions'),
)
assert.equal(
  follow('the examples even the part about what to do if something goes wrong'),
  tokens.indexOf('wrong'),
)
assert.equal(follow('let your eyes close', true), tokens.lastIndexOf('close'))
assert.equal(follow('take a deep relaxing breath', true), null)
assert.equal(
  follow("and we'll start at the top of the file"),
  tokens.length - 1,
)
assert.equal(tracker(['constructor', 'prototype'])('constructor prototype'), 1)
assert.equal(tracker(['readme', 'ASMR'])('read me a s m r'), 1)
console.log('Passed recorder, pauses, speech alignment, and ad-lib recovery')
