import { Controller } from '@hotwired/stimulus'

const formatTime = (seconds) =>
  Math.floor(seconds / 60) +
  ':' +
  String(Math.floor(seconds % 60)).padStart(2, '0')

export default class extends Controller {
  static targets = [
    'audio',
    'choice',
    'play',
    'sleep',
    'options',
    'volume',
    'seek',
    'sound',
    'track',
    'kind',
    'bars',
    'elapsed',
    'duration',
    'error',
    'waves',
  ]

  connect() {
    this.deadline = 0
    this.audioTarget.volume = Number(this.volumeTarget.value)
    this.resize = new ResizeObserver(() => this.waveform())
    this.resize.observe(this.barsTarget)
    this.clock = setInterval(() => this.tick(), 1000)
    this.state()
  }

  disconnect() {
    clearInterval(this.clock)
    this.resize.disconnect()
    this.audioTarget.pause()
  }

  state() {
    const { paused } = this.audioTarget
    this.playTarget.setAttribute('aria-label', paused ? 'Play' : 'Pause')
    this.playTarget
      .querySelector('path')
      .setAttribute(
        'd',
        paused ? 'M6 3 21 12 6 21Z' : 'M6 4h3v16H6ZM15 4h3v16h-3Z',
      )
    for (const button of this.choiceTargets) {
      const active =
        !paused && button.dataset.src === this.audioTarget.getAttribute('src')
      button.textContent = active ? 'Ⅱ' : '▶'
      button.setAttribute(
        'aria-label',
        (active ? 'Pause ' : 'Play ') + button.dataset.title,
      )
    }
  }

  async start() {
    this.errorTarget.textContent = ''
    try {
      await this.audioTarget.play()
    } catch (error) {
      if (error.name !== 'AbortError')
        this.errorTarget.textContent =
          'Playback failed. Check your connection and try again.'
    }
  }

  toggle() {
    this.audioTarget.paused ? this.start() : this.audioTarget.pause()
  }

  select({ currentTarget: { dataset } }) {
    const audio = this.audioTarget
    if (audio.getAttribute('src') === dataset.src) return this.toggle()
    audio.src = dataset.src
    audio.loop = dataset.src === 'rain.mp3'
    this.trackTarget.textContent = dataset.title
    this.kindTarget.textContent = audio.loop
      ? 'Ambient loop · No speech'
      : 'README ASMR · Justin Bowen'
    this.start()
  }

  progress() {
    const { duration, currentTime } = this.audioTarget
    if (!Number.isFinite(duration)) return
    this.seekTarget.max = duration
    this.seekTarget.value = currentTime
    this.elapsedTarget.textContent = formatTime(currentTime)
    this.durationTarget.textContent = formatTime(Math.round(duration))
    this.seekTarget.setAttribute(
      'aria-valuetext',
      this.elapsedTarget.textContent + ' of ' + this.durationTarget.textContent,
    )
    const bars = Array.from(this.barsTarget.children)
    const n = (bars.length * currentTime) / duration
    bars.forEach((bar, i) => bar.classList.toggle('played', i < n))
  }

  waveform() {
    const bars = this.barsTarget
    bars.replaceChildren()
    const count = bars.clientWidth / 6
    for (let i = 0; i < count; i++) {
      const bar = document.createElement('i')
      bar.style.height =
        12 +
        Math.abs(
          Math.sin(i * 13.76) * Math.cos(i * 0.135) + Math.sin(i * 9) * 0.32,
        ) *
          65 +
        '%'
      bars.append(bar)
    }
    this.progress()
  }

  seek() {
    this.audioTarget.currentTime = Number(this.seekTarget.value)
  }

  mute() {
    const audio = this.audioTarget
    if (audio.volume) audio.muted = !audio.muted
    else {
      audio.volume = 0.7
      audio.muted = false
    }
  }

  volume() {
    this.audioTarget.volume = Number(this.volumeTarget.value)
    this.audioTarget.muted = false
  }

  soundState() {
    const audio = this.audioTarget
    const off = audio.muted || !audio.volume
    this.volumeTarget.value = off ? 0 : audio.volume
    this.soundTarget.setAttribute('aria-label', off ? 'Unmute' : 'Mute')
    this.wavesTarget.setAttribute(
      'd',
      off ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14',
    )
  }

  tick() {
    if (this.deadline && Date.now() >= this.deadline) {
      this.audioTarget.pause()
      this.deadline = 0
    }
    this.sleepTarget.querySelector('span').textContent = this.deadline
      ? formatTime(Math.ceil((this.deadline - Date.now()) / 1000))
      : 'Sleep timer'
  }

  menu(open) {
    this.optionsTarget.hidden = !open
    this.sleepTarget.setAttribute('aria-expanded', open)
    if (open) this.optionsTarget.querySelector('button').focus()
  }

  toggleMenu() {
    this.menu(this.optionsTarget.hidden)
  }
  outside({ target }) {
    if (!target.closest('.timer')) this.menu(false)
  }
  escape() {
    if (!this.optionsTarget.hidden) {
      this.menu(false)
      this.sleepTarget.focus()
    }
  }

  timer({ target }) {
    if (!target.matches('button')) return
    const minutes = Number(target.value)
    this.deadline = minutes ? Date.now() + minutes * 60000 : 0
    this.escape()
    this.tick()
  }
}
