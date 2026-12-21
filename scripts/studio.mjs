import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const dir = 'tmp/studio'
mkdirSync(dir, { recursive: true })
copyFileSync('studio/index.html', dir + '/index.html')
copyFileSync('studio/trailer.md', dir + '/trailer.md')
const text = readFileSync('README.md', 'utf8')
  .split('## Project links')[0]
  .split('## Getting started')[1]
writeFileSync(
  dir + '/first.md',
  `Good evening. I’m Justin Bowen. Tonight we’re reading our own README dot M D.

Getting started.${text.replace(/^#+ /gm, '').trimEnd()}

End of file.

Good night.`,
)
console.log(
  'Open http://127.0.0.1:8290/ to record. Control-C stops the studio.',
)
const result = spawnSync(
  'python3',
  ['-m', 'http.server', '8290', '--bind', '127.0.0.1', '--directory', dir],
  { stdio: 'inherit' },
)
process.exitCode = result.status ?? 1
