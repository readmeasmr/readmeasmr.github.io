// Match a short suffix, never the clock. Partial hypotheses can be rewritten
// by the decoder, so replace each partial instead of appending it.
export function words(text) {
  return [...text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)]
}
export function parts(text) {
  const key = text.toLowerCase().replaceAll('’', "'")
  const names = {
    readme: 'read me',
    asmr: 'a s m r',
    md: 'm d',
    "i'm": 'i am',
    "i'll": 'i will',
    "we'll": 'we will',
    "it's": 'it is',
    "don't": 'do not',
    "you're": 'you are',
    "we're": 'we are',
  }
  return (Object.hasOwn(names, key) ? names[key] : key).split(' ')
}
export function tracker(tokens, start = 0) {
  const script = tokens.flatMap((w, i) => parts(w).map((key) => ({ key, i })))
  let cursor = script.findIndex((w) => w.i >= start),
    previous = [],
    partial = ''
  if (cursor < 0) cursor = 0
  return (text, final = false) => {
    const unchanged = partial === text
    partial = final ? '' : text
    const input = words(text).flatMap((m) => parts(m[0]))
    if (!input.length) return null
    const heard = previous.concat(input).slice(-10)
    if (final) previous = heard
    if (unchanged) return null
    let best = -1,
      score = 0,
      prior
    const begin = Math.max(0, cursor - 12),
      end = Math.min(script.length, cursor + 56)
    // Local sequence alignment tolerates dropped words, false starts and ad libs.
    let last = Array(end - begin + 1).fill(0)
    for (const word of heard) {
      const row = [0]
      for (let j = begin; j < end; j++) {
        const k = j - begin
        row.push(
          Math.max(
            0,
            last[k] + (word === script[j].key ? 3 : -2),
            last[k + 1] - 1.5,
            row[k] - 1.5,
          ),
        )
      }
      prior = last
      last = row
    }
    for (let j = cursor; j < end; j++) {
      const offset =
        script[j].key === heard.at(-1)
          ? 0
          : final && script[j].key === heard.at(-2)
            ? 1
            : 2
      if (
        offset === 2 ||
        (offset === 1 &&
          (input.length < 3 || heard.at(-3) !== script[j - 1]?.key))
      )
        continue
      const gap = j - cursor
      const strength = (offset ? prior : last)[j - begin + 1]
      const needed = gap === 0 ? 3 : gap < 4 ? 4.5 : gap < 15 ? 6 : 9
      const value = strength - gap * 0.17 - offset * 2
      if (strength >= needed && value > score) {
        best = j
        score = value
      }
    }
    if (best < 0) return null
    cursor = best + 1
    return script[best].i
  }
}
