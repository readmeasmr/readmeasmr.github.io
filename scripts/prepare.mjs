import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  constants,
} from 'node:fs'
import { read } from './build.mjs'
import { strict as assert } from 'node:assert'

const [id, input, title, description, type = 'full'] = process.argv.slice(2)
assert(
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id || '') &&
    input &&
    title &&
    description &&
    ['full', 'trailer', 'bonus'].includes(type),
  'Expected slug input-file "title" "description" [trailer|full|bonus]',
)
const show = read('show.json')
const file = 'episodes/' + id + '.mp3'
assert(
  !existsSync(file) && !show.episodes.some((e) => e.id === id),
  'Choose a new episode slug',
)
mkdirSync('tmp', { recursive: true })
mkdirSync('episodes', { recursive: true })
const run = (app, args) => execFileSync(app, args, { encoding: 'utf8' })
const format = input.endsWith('.pcm')
  ? ['-f', 's16le', '-ar', '44100', '-ac', '1']
  : []
const ffmpeg = (...args) =>
  run('ffmpeg', [
    '-v',
    'error',
    '-nostdin',
    ...format,
    '-i',
    input,
    '-map',
    '0:a:0',
    '-map_metadata',
    '-1',
    ...args,
  ])
const filters =
  'aformat=channel_layouts=mono,highpass=f=55,loudnorm=I=-16:TP=-2:LRA=11'
const pass = spawnSync(
  'ffmpeg',
  [
    '-nostdin',
    '-hide_banner',
    '-nostats',
    ...format,
    '-i',
    input,
    '-map',
    '0:a:0',
    '-af',
    filters + ':print_format=json',
    '-f',
    'null',
    '-',
  ],
  { encoding: 'utf8' },
)
assert(pass.status === 0, pass.stderr || 'Install ffmpeg')
const stats = JSON.parse(
  pass.stderr.slice(
    pass.stderr.lastIndexOf('{'),
    pass.stderr.lastIndexOf('}') + 1,
  ),
)
assert(
  Number.isFinite(Number(stats.input_i)),
  'Recording is silent or too short',
)
const measured = [
  'measured_I=' + stats.input_i,
  'measured_TP=' + stats.input_tp,
  'measured_LRA=' + stats.input_lra,
  'measured_thresh=' + stats.input_thresh,
  'offset=' + stats.target_offset,
  'linear=true',
]
const scratch = 'tmp/' + id + '.mp3'
ffmpeg(
  '-af',
  [filters, ...measured].join(':'),
  '-ar',
  '44100',
  '-ac',
  '1',
  '-b:a',
  '96k',
  '-metadata',
  'title=' + title,
  '-metadata',
  'artist=' + show.author,
  '-y',
  scratch,
)
const seconds = Math.round(
  Number(
    run('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      scratch,
    ]),
  ),
)
assert(seconds > 0)
copyFileSync(scratch, file, constants.COPYFILE_EXCL)
show.episodes.unshift({
  id,
  title,
  description,
  type,
  date: new Date().toISOString(),
  seconds,
})
writeFileSync('show.json', JSON.stringify(show, null, 2) + '\n')
console.log(
  'Prepared',
  file,
  'for local review. Listen through before staging or pushing.',
)
