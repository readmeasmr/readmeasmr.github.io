import { words, tracker } from './alignment.mjs'
let loading
export async function loadModel() {
  if (!loading)
    loading = (async () => {
      await new Promise((ok, fail) => {
        const lib = document.createElement('script')
        lib.src = '/vosk.js'
        lib.onload = ok
        lib.onerror = () =>
          fail(Error('Restart the studio to fetch the speech engine.'))
        document.head.append(lib)
      })
      return window.Vosk.createModel(
        new URL('/english-0.15.tar.gz', location.href).href,
        -1,
      )
    })().catch((error) => {
      loading = null
      throw error
    })
  let timer
  try {
    return await Promise.race([
      loading,
      new Promise((_, fail) => {
        timer = setTimeout(
          () =>
            fail(Error('Model timed out. Save your take before reloading.')),
          45000,
        )
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
export function listen(model, input, onWords, onError) {
  const decoder = new model.KaldiRecognizer(16000)
  decoder.on('partialresult', (m) => onWords(m.result.partial, false))
  decoder.on('result', (m) => onWords(m.result.text, true))
  decoder.on('error', onError)
  input.port.onmessage = ({ data }) => decoder.acceptWaveformFloat(data, 16000)
  return () => {
    input.port.onmessage = null
    decoder.remove()
  }
}
export function render(script, area) {
  const matches = words(script),
    nodes = []
  let pos = 0
  const frag = document.createDocumentFragment()
  for (const m of matches) {
    frag.append(script.slice(pos, m.index))
    const span = document.createElement('span')
    span.textContent = m[0]
    span.dataset.n = nodes.length
    nodes.push(span)
    frag.append(span)
    pos = m.index + m[0].length
  }
  frag.append(script.slice(pos))
  area.replaceChildren(frag)
  area.scrollTop = 0
  let active = -1,
    match
  function mark(i) {
    if (i === active || !nodes[i]) return
    if (active >= 0) nodes[active].className = ''
    active = i
    const current = nodes[i]
    current.className = 'current'
    const top = current.offsetTop - area.clientHeight * 0.32
    if (Math.abs(top - area.scrollTop) > 18)
      area.scrollTo({
        top,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }
  function jump(i) {
    match = tracker(
      matches.map((m) => m[0]),
      i,
    )
    mark(i)
  }
  jump(0)
  area.onclick = (e) => {
    if (e.target.dataset.n !== undefined) jump(Number(e.target.dataset.n))
  }
  return (text, final) => {
    const n = match(text, final)
    if (n !== null) mark(n)
  }
}
