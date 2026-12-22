import { words, tracker } from 'studio/alignment'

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
