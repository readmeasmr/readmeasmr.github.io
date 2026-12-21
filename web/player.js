const find = (selector) => document.querySelector(selector)
const audio = find('audio')
const play = find('#play')
const seek = find('#seek')
const volume = find('#volume')
const timer = find('#sleep')
const options = find('#options')
const bars = find('#bars')
const fmt = (s) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
audio.volume = Number(volume.value)
function renderState() {
  const paused = audio.paused
  play.setAttribute('aria-label', paused ? 'Play' : 'Pause')
  play
    .querySelector('path')
    .setAttribute(
      'd',
      paused ? 'M6 3 21 12 6 21Z' : 'M6 4h3v16H6ZM15 4h3v16h-3Z',
    )
  for (const button of document.querySelectorAll('[data-src]')) {
    const active = !paused && button.dataset.src === audio.getAttribute('src')
    button.textContent = active ? 'Ⅱ' : '▶'
    button.setAttribute(
      'aria-label',
      (active ? 'Pause ' : 'Play ') + button.dataset.title,
    )
  }
}
function start() {
  find('#error').textContent = ''
  audio.play().catch((e) => {
    if (e.name !== 'AbortError')
      find('#error').textContent =
        'Playback failed. Check your connection and try again.'
  })
}
play.onclick = () => (audio.paused ? start() : audio.pause())
audio.onplay = audio.onpause = renderState
for (const button of document.querySelectorAll('[data-src]')) {
  button.onclick = () => {
    if (audio.getAttribute('src') === button.dataset.src) return play.click()
    audio.src = button.dataset.src
    audio.loop = button.dataset.src === 'rain.mp3'
    find('#track').textContent = button.dataset.title
    find('#kind').textContent = audio.loop
      ? 'Ambient loop · No speech'
      : 'README ASMR · Justin Bowen'
    start()
  }
}
function progress() {
  if (!Number.isFinite(audio.duration)) return
  seek.max = audio.duration
  seek.value = audio.currentTime
  find('#elapsed').textContent = fmt(audio.currentTime)
  find('#duration').textContent = fmt(Math.round(audio.duration))
  seek.setAttribute(
    'aria-valuetext',
    fmt(audio.currentTime) + ' of ' + fmt(Math.round(audio.duration)),
  )
  const n = (bars.children.length * audio.currentTime) / audio.duration
  Array.from(bars.children).forEach((bar, i) =>
    bar.classList.toggle('played', i < n),
  )
}
new ResizeObserver(() => {
  bars.replaceChildren()
  for (let i = 0; i < bars.clientWidth / 6; i++) {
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
  progress()
}).observe(bars)
audio.onloadedmetadata = audio.ontimeupdate = progress
seek.oninput = () => {
  audio.currentTime = Number(seek.value)
}
find('#sound').onclick = () => {
  if (!audio.volume) {
    audio.volume = 0.7
    audio.muted = false
  } else audio.muted = !audio.muted
}
volume.oninput = () => {
  audio.volume = Number(volume.value)
  audio.muted = false
}
audio.onvolumechange = () => {
  const off = audio.muted || !audio.volume
  volume.value = off ? 0 : audio.volume
  find('#sound').setAttribute('aria-label', off ? 'Unmute' : 'Mute')
  find('#waves').setAttribute(
    'd',
    off ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14',
  )
}
let deadline = 0
function tick() {
  if (deadline && Date.now() >= deadline) {
    audio.pause()
    deadline = 0
  }
  timer.querySelector('span').textContent = deadline
    ? fmt(Math.ceil((deadline - Date.now()) / 1000))
    : 'Sleep timer'
}
function menu(open) {
  options.hidden = !open
  timer.setAttribute('aria-expanded', open)
  if (open) options.querySelector('button').focus()
}
timer.onclick = () => menu(options.hidden)
options.onclick = (e) => {
  if (!e.target.matches('button')) return
  const minutes = Number(e.target.value)
  deadline = minutes ? Date.now() + minutes * 60000 : 0
  menu(false)
  timer.focus()
  tick()
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !options.hidden) {
    menu(false)
    timer.focus()
  }
})
document.addEventListener('click', (e) => {
  if (!e.target.closest('.timer')) menu(false)
})
document.addEventListener('visibilitychange', tick)
setInterval(tick, 1000)
renderState()
