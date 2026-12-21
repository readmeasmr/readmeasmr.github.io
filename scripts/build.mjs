import {
  readFileSync,
  writeFileSync,
  cpSync,
  statSync,
  mkdirSync,
  rmSync,
} from 'node:fs'
import { strict as assert } from 'node:assert'
export const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const xml = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
const https = (s) => new URL(s).protocol === 'https:'
export function build(show, output) {
  const { base, name, author, description, ownerEmail } = show
  assert(https(base) && base.endsWith('/'))
  const ids = new Set(),
    urls = new Set()
  const episodes = show.episodes
    .map((e) => {
      assert(
        /^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id) && !ids.has(e.id),
        'Use a unique slug',
      )
      assert(
        e.title &&
          e.description &&
          ['trailer', 'full', 'bonus'].includes(e.type),
      )
      assert(Number.isInteger(e.seconds) && e.seconds > 0)
      assert(
        Date.parse(e.date) <= Date.now(),
        'Release dates must be in the past',
      )
      const media = e.media || e.id
      assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(media))
      const file = 'audio/' + media + '.mp3'
      const url = e.url || base + file
      const bytes = e.url
        ? e.bytes
        : statSync('episodes/' + (e.media || e.id) + '.mp3').size
      assert(
        https(url) &&
          !urls.has(url) &&
          Number.isSafeInteger(bytes) &&
          bytes > 0,
      )
      ids.add(e.id)
      urls.add(url)
      return { ...e, bytes, url, file, local: !e.url, src: e.url || file }
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  const live = episodes.length > 0
  if (live)
    assert(
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail),
      'Set a public podcast contact email in show.json',
    )
  const button = (src, title) =>
    '<button aria-label="Play ' +
    xml(title) +
    '" data-src="' +
    xml(src) +
    '" data-title="' +
    xml(title) +
    '">▶</button>'
  const rows = episodes
    .map(
      (e) =>
        '<article class="episode" id="' +
        e.id +
        '">' +
        button(e.src, e.title) +
        '<div><strong>' +
        xml(e.title) +
        '</strong><p>' +
        xml(e.description) +
        '</p><small>' +
        e.date.slice(0, 10) +
        ' · <a href="' +
        xml(e.src) +
        '" download>MP3</a></small></div></article>',
    )
    .join('')
  const first =
    '<article class="episode"><img width="60" height="60" src="cover.jpg" alt=""><div><strong>Welcome to README ASMR</strong><p>The first reading is on its way. Until then, settle in with the rain.</p></div><span class="tag">Coming soon</span></article>'
  const tags = {
    base: xml(base),
    discovery: live
      ? '<link rel="alternate" type="application/rss+xml" title="README ASMR" href="feed.xml">'
      : '',
    follow: live ? '<a href="feed.xml">RSS feed</a>' : '',
    episodes: live
      ? rows +
        '<div class="episode">' +
        button('rain.mp3', 'Rain at the window') +
        'Rain at the window · Ambient loop</div>'
      : first,
  }
  const html = readFileSync('web/index.html', 'utf8').replace(
    /{{(\w+)}}/g,
    (_, k) => tags[k],
  )
  assert(output === 'dist' || output === 'tmp/test-site')
  rmSync(output, { recursive: true, force: true })
  cpSync('web', output, { recursive: true })
  writeFileSync(output + '/index.html', html)
  if (!live) return
  mkdirSync(output + '/audio')
  // Keep old enclosure URLs playable for apps with a cached feed.
  for (const e of episodes) {
    if (!e.local) continue
    for (const name of [e.media || e.id, ...(e.previousMedia || [])]) {
      assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
      cpSync('episodes/' + name + '.mp3', output + '/audio/' + name + '.mp3')
    }
  }
  const items = episodes
    .map(
      (e) => `<item>
<title>${xml(e.title)}</title>
<description>${xml(e.description)}</description>
<link>${xml(base)}#${e.id}</link>
<guid isPermaLink="false">readmeasmr.com/${e.id}</guid>
<pubDate>${new Date(e.date).toUTCString()}</pubDate>
<itunes:duration>${e.seconds}</itunes:duration>
<itunes:episodeType>${e.type}</itunes:episodeType>
<itunes:explicit>false</itunes:explicit>
<enclosure url="${xml(e.url)}" length="${e.bytes}" type="audio/mpeg"/>
</item>`,
    )
    .join('\n')
  writeFileSync(
    output + '/feed.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xml(name)}</title>
<link>${xml(base)}</link>
<atom:link href="${xml(base)}feed.xml" rel="self" type="application/rss+xml"/>
<language>en-US</language>
<description>${xml(description)}</description>
<itunes:author>${xml(author)}</itunes:author>
<itunes:owner><itunes:name>${xml(author)}</itunes:name><itunes:email>${xml(ownerEmail)}</itunes:email></itunes:owner>
<itunes:image href="${xml(base)}cover.jpg"/>
<itunes:category text="Health &amp; Fitness"><itunes:category text="Mental Health"/></itunes:category>
<itunes:category text="Technology"/>
<itunes:explicit>false</itunes:explicit>
<itunes:type>episodic</itunes:type>
${items}
</channel></rss>\n`,
  )
}
if (process.argv[1]?.endsWith('/build.mjs')) build(read('show.json'), 'dist')
