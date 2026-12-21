import { render, listen, loadModel } from './voice.mjs'
import { review, hasUnsaved } from './review.mjs'
const $ = (s) => document.querySelector(s)
const record = $('#record'),
  pause = $('#pause'),
  stop = $('#stop'),
  follow = $('#follow'),
  choose = $('#script'),
  reader = $('#reader'),
  editor = $('#editor'),
  statusLine = $('#status')
let recorder,
  stream,
  timer,
  started,
  elapsed = 0,
  ctx,
  disconnect,
  mic,
  input,
  advance,
  run = 0
const scripts = {}
const status = (text) => {
  statusLine.textContent = text
}
function paint() {
  advance = render(scripts[choose.value], reader)
}
function edit(on) {
  if (on) editor.value = scripts[choose.value]
  else {
    scripts[choose.value] = editor.value
    paint()
  }
  reader.hidden = on
  editor.hidden = !on
  $('#edit').textContent = on ? 'Done' : 'Edit script'
  if (on) editor.focus()
  choose.disabled = on
  record.disabled = follow.disabled = $('#reset').disabled = on
}
async function load() {
  const key = choose.value
  if (!(key in scripts))
    scripts[key] =
      key === 'custom' ? '' : await (await fetch(key + '.md')).text()
  if (choose.value !== key) return
  if (!scripts[key]) edit(true)
  else paint()
}
choose.onchange = load
$('#edit').onclick = () => edit(editor.hidden)
$('#reset').onclick = paint
for (const [id, delta] of [
  ['#smaller', -3],
  ['#larger', 3],
])
  $(id).onclick = () => {
    const size = Math.min(
      72,
      Math.max(20, parseFloat(getComputedStyle(reader).fontSize) + delta),
    )
    document.documentElement.style.setProperty('--size', size + 'px')
  }
function clock() {
  const s = Math.floor(
    (elapsed + (started ? performance.now() - started : 0)) / 1000,
  )
  $('output').textContent = [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
function controls(busy = false) {
  const active = !!stream
  const tracking = !!ctx
  for (const s of ['#edit', '#script', '#import'])
    $(s).disabled = busy || active
  $('#review').disabled = busy || active || !$('#original').src
  follow.disabled = busy || recorder?.state === 'paused'
  follow.setAttribute('aria-pressed', String(tracking))
  follow.textContent = tracking ? 'Following voice' : 'Follow voice'
  record.disabled = busy || !!recorder
  pause.disabled = busy || !recorder
  stop.disabled = !recorder || recorder.state === 'inactive'
  pause.textContent = recorder?.state === 'paused' ? 'Resume' : 'Pause'
}
async function getMic() {
  if (!stream)
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        channelCount: 1,
      },
    })
}
function endTracking() {
  run++
  disconnect?.()
  disconnect = null
  mic?.disconnect()
  input?.disconnect()
  ctx?.close()
  ctx = mic = input = null
  if (!recorder) {
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
  }
  controls()
}
function endStatus() {
  status(
    recorder
      ? 'Recording locally.'
      : 'Microphone off. Click any word to set your place.',
  )
}
follow.onclick = async () => {
  if (ctx) {
    endTracking()
    endStatus()
    return
  }
  if (!scripts[choose.value]?.trim()) {
    status('Add a script first.')
    return
  }
  controls(true)
  status('Loading the English model on this device…')
  const ticket = ++run
  try {
    ctx = new AudioContext({ sampleRate: 16000 })
    await ctx.resume()
    await ctx.audioWorklet.addModule('/processor.js')
    const model = await loadModel()
    if (run !== ticket) return
    status('Waiting for microphone access…')
    await getMic()
    mic = ctx.createMediaStreamSource(stream)
    input = new AudioWorkletNode(ctx, 'mic-input')
    disconnect = listen(
      model,
      input,
      (text, final) => {
        if (run !== ticket || recorder?.state === 'paused') return
        advance(text, final)
      },
      () => {
        if (run === ticket) {
          endTracking()
          status(
            'Speech recognition stopped. Click a word to continue manually.',
          )
        }
      },
    )
    mic.connect(input).connect(ctx.destination)
    status(
      recorder
        ? 'Recording and following your voice.'
        : 'Rehearsing locally. Choose Record to save a take.',
    )
    controls()
  } catch (e) {
    if (ticket !== run) return
    endTracking()
    status(
      'Follow voice unavailable. ' +
        e.message +
        ' Click a word to move manually.',
    )
  }
}
function release() {
  recorder = null
  clearInterval(timer)
  endTracking()
}
record.onclick = async () => {
  if (hasUnsaved()) {
    status('Save your previous take in Review take first.')
    return
  }
  controls(true)
  status('Waiting for microphone access…')
  try {
    await getMic()
    recorder = new MediaRecorder(stream, { audioBitsPerSecond: 192000 })
    const chunks = []
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onstop = () => {
      release()
      if (!chunks.length) {
        status('No audio captured. Check the microphone.')
        return
      }
      const type = chunks[0].type
      const ext = type.includes('mp4')
        ? 'm4a'
        : type.includes('ogg')
          ? 'ogg'
          : 'webm'
      status('Microphone off. Review your take before closing.')
      review(
        new Blob(chunks, { type }),
        choose.value + '-' + Date.now() + '.' + ext,
        choose.value,
        true,
      )
    }
    recorder.start(1000)
    elapsed = 0
    started = performance.now()
    clock()
    timer = setInterval(clock, 250)
    status(ctx ? 'Recording and following your voice.' : 'Recording locally.')
    controls()
  } catch (e) {
    release()
    status('Could not record. ' + e.message)
  }
}
pause.onclick = () => {
  if (recorder.state === 'recording') {
    recorder.pause()
    ctx?.suspend()
    elapsed += performance.now() - started
    started = 0
    status('Paused')
  } else {
    recorder.resume()
    ctx?.resume()
    started = performance.now()
    status(ctx ? 'Recording and following your voice.' : 'Recording locally.')
  }
  controls()
}
stop.onclick = () => {
  recorder.stop()
  controls(true)
}
$('#import').onclick = () => {
  if (hasUnsaved()) {
    status('Save your previous take first.')
    return
  }
  $('#file').click()
}
$('#file').onchange = (e) => {
  const file = e.target.files[0]
  if (file) review(file, file.name, choose.value, false)
  e.target.value = ''
}
window.onbeforeunload = (e) => {
  if (hasUnsaved() || recorder) {
    e.preventDefault()
    e.returnValue = true
  }
}
load()
