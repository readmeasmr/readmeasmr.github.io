// Exercise controls without requesting a real microphone.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { strict as assert } from 'node:assert'
const script = readFileSync('studio/index.html', 'utf8')
  .split('<script>')[1]
  .split('</script>')[0]
const elements = new Map()
const get = (key) => {
  if (!elements.has(key)) elements.set(key, { pause() {}, value: 'trailer' })
  return elements.get(key)
}
let released = false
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
})
await get('#record').onclick()
assert.equal(get('#status').textContent, 'Recording locally')
get('#pause').onclick()
assert.equal(get('#pause').textContent, 'Resume')
get('#pause').onclick()
get('#stop').onclick()
assert(released)
assert.match(get('a').download, /^trailer-\d+.webm$/)
assert.equal(get('a').hidden, false)
URL.revokeObjectURL(get('a').href)
console.log('Passed recording controls with simulated microphone')
