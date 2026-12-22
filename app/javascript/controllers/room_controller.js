import { Controller } from '@hotwired/stimulus'
import { VoiceSession, vosk } from 'active_agent/voice'
import { render } from 'studio/prompter'

export default class extends Controller {
  static targets = [
    'script',
    'edit',
    'reset',
    'reader',
    'editor',
    'record',
    'follow',
    'pause',
    'stop',
    'status',
    'import',
    'file',
    'review',
    'clock',
  ]
  static values = {
    scripts: Object,
    voice: Object,
    engine: String,
    worklet: String,
  }

  connect() {
    this.closed = false
    this.scripts = this.scriptsValue
    this.generation = 0
    this.load()
  }

  disconnect() {
    this.closed = true
    if (this.recorder && this.recorder.state !== 'inactive')
      this.recorder.stop()
    this.release()
    this.session?.dispose()
  }

  get review() {
    return this.application.getControllerForElementAndIdentifier(
      this.element,
      'review',
    )
  }
  get script() {
    return this.scriptTarget.value
  }
  status(text) {
    this.statusTarget.textContent = text
  }

  paint() {
    this.advance = render(this.scripts[this.script], this.readerTarget)
  }

  edit() {
    const editing = this.editorTarget.hidden
    if (editing) this.editorTarget.value = this.scripts[this.script]
    else {
      this.scripts[this.script] = this.editorTarget.value
      this.paint()
    }
    this.readerTarget.hidden = editing
    this.editorTarget.hidden = !editing
    this.editTarget.textContent = editing ? 'Done' : 'Edit script'
    if (editing) this.editorTarget.focus()
    for (const control of [
      this.scriptTarget,
      this.recordTarget,
      this.followTarget,
      this.resetTarget,
      this.importTarget,
    ])
      control.disabled = editing
  }

  load() {
    this.scripts[this.script] ? this.paint() : this.edit()
  }
  smaller() {
    this.resize(-3)
  }
  larger() {
    this.resize(3)
  }
  resize(delta) {
    const size = Math.min(
      72,
      Math.max(
        20,
        parseFloat(getComputedStyle(this.readerTarget).fontSize) + delta,
      ),
    )
    this.element.style.setProperty('--size', size + 'px')
  }

  clock() {
    const s = Math.floor(
      (this.elapsed + (this.started ? performance.now() - this.started : 0)) /
        1000,
    )
    this.clockTarget.textContent = [Math.floor(s / 60), s % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  }

  controls(busy = false) {
    if (this.closed) return
    const active = !!this.stream
    const paused = this.recorder?.state === 'paused'
    for (const control of [
      this.editTarget,
      this.scriptTarget,
      this.importTarget,
    ])
      control.disabled = busy || active
    this.reviewTarget.disabled = busy || active || !this.review?.blob
    this.followTarget.disabled = busy || paused
    this.followTarget.setAttribute('aria-pressed', String(!!this.audioContext))
    this.followTarget.textContent = this.audioContext
      ? 'Following voice'
      : 'Follow voice'
    this.recordTarget.disabled = busy || !!this.recorder
    this.pauseTarget.disabled = busy || !this.recorder
    this.stopTarget.disabled =
      !this.recorder || this.recorder.state === 'inactive'
    this.pauseTarget.textContent = paused ? 'Resume' : 'Pause'
  }

  async getMic() {
    if (this.stream) return
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        channelCount: 1,
      },
    })
    if (this.closed) {
      stream.getTracks().forEach((track) => track.stop())
      throw new Error('Studio closed.')
    }
    this.stream = stream
  }

  endTracking() {
    this.generation++
    if (this.input) this.input.port.onmessage = null
    this.session?.stop()
    this.mic?.disconnect()
    this.input?.disconnect()
    this.audioContext?.close()
    this.audioContext = this.mic = this.input = null
    if (!this.recorder) {
      this.stream?.getTracks().forEach((track) => track.stop())
      this.stream = null
    }
    this.controls()
  }

  async voiceSession() {
    const config = this.voiceValue
    if (config.provider !== 'vosk') throw new Error('Unknown browser model.')
    if (!window.Vosk)
      await new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = this.engineValue
        script.onload = resolve
        script.onerror = () =>
          reject(
            new Error('Restart with bin/studio to install the speech engine.'),
          )
        document.head.append(script)
      })
    return new VoiceSession({
      adapter: vosk({ engine: window.Vosk, modelUrl: config.model }),
      sampleRate: config.sample_rate,
      onResult: ({ text, type }) => this.advance(text, type === 'final'),
      onError: () => {
        this.endTracking()
        this.status(
          'Voice tracking stopped. Click a word to continue manually.',
        )
      },
    })
  }

  async follow() {
    if (this.audioContext) {
      this.endTracking()
      this.status(
        this.recorder
          ? 'Recording locally.'
          : 'Microphone off. Click any word to set your place.',
      )
      return
    }
    if (!this.scripts[this.script].trim())
      return this.status('Add a script first.')
    this.controls(true)
    this.status('Loading the English model on this device…')
    const ticket = ++this.generation
    try {
      const context = (this.audioContext = new AudioContext({
        sampleRate: this.voiceValue.sample_rate,
      }))
      await context.resume()
      await context.audioWorklet.addModule(this.workletValue)
      if (ticket !== this.generation) return
      this.session ??= await this.voiceSession()
      if (ticket !== this.generation) return
      await this.session.start()
      if (ticket !== this.generation) return
      this.status('Waiting for microphone access…')
      await this.getMic()
      this.mic = context.createMediaStreamSource(this.stream)
      this.input = new AudioWorkletNode(context, 'mic-input')
      this.input.port.onmessage = ({ data }) => this.session.accept(data)
      this.mic.connect(this.input).connect(context.destination)
      this.status(
        this.recorder
          ? 'Recording and following your voice.'
          : 'Rehearsing locally. Choose Record to save a take.',
      )
      this.controls()
    } catch (error) {
      if (ticket !== this.generation) return
      this.endTracking()
      this.status(
        'Follow voice unavailable. ' +
          error.message +
          ' Click a word to move manually.',
      )
    }
  }

  release() {
    this.recorder = null
    clearInterval(this.timer)
    this.endTracking()
  }

  async record() {
    if (this.review.unsaved)
      return this.status('Save your previous take in Review take first.')
    this.controls(true)
    this.status('Waiting for microphone access…')
    try {
      await this.getMic()
      const recorder = (this.recorder = new MediaRecorder(this.stream, {
        audioBitsPerSecond: 192000,
      }))
      const chunks = []
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      recorder.onstop = () => {
        this.release()
        if (this.closed) return
        if (!chunks.length)
          return this.status('No audio captured. Check the microphone.')
        const type = chunks[0].type
        const ext = type.includes('mp4')
          ? 'm4a'
          : type.includes('ogg')
            ? 'ogg'
            : 'webm'
        this.status('Microphone off. Review your take before closing.')
        this.review.take(
          new Blob(chunks, { type }),
          this.script + '-' + Date.now() + '.' + ext,
          this.script,
          true,
        )
        this.controls()
      }
      recorder.start(1000)
      this.elapsed = 0
      this.started = performance.now()
      this.clock()
      this.timer = setInterval(() => this.clock(), 250)
      this.status(
        this.audioContext
          ? 'Recording and following your voice.'
          : 'Recording locally.',
      )
      this.controls()
    } catch (error) {
      this.release()
      if (!this.closed) this.status('Could not record. ' + error.message)
    }
  }

  pause() {
    if (this.recorder.state === 'recording') {
      this.recorder.pause()
      this.session?.pause()
      this.audioContext?.suspend()
      this.elapsed += performance.now() - this.started
      this.started = 0
      this.status('Paused')
    } else {
      this.recorder.resume()
      this.session?.resume()
      this.audioContext?.resume()
      this.started = performance.now()
      this.status(
        this.audioContext
          ? 'Recording and following your voice.'
          : 'Recording locally.',
      )
    }
    this.controls()
  }

  stop() {
    this.recorder.stop()
    this.controls(true)
  }

  openTake() {
    if (this.review.unsaved)
      return this.status('Save your previous take first.')
    this.fileTarget.click()
  }

  importTake() {
    const file = this.fileTarget.files[0]
    if (file) this.review.take(file, file.name, this.script, false)
    this.fileTarget.value = ''
    this.controls()
  }

  leaving(event) {
    if (this.review?.unsaved || this.recorder) {
      event.preventDefault()
      event.returnValue = true
    }
  }
}
