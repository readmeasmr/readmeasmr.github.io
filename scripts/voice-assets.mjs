import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  existsSync,
  renameSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { resolve } from 'node:path'

// Keep both the engine and acoustic data off Pages and out of Git.
export function installVoice() {
  const cache = resolve('tmp/voice')
  mkdirSync(cache, { recursive: true })
  if (
    existsSync(cache + '/vosk.js') &&
    existsSync(cache + '/english-0.15.tar.gz')
  )
    return
  const dir = mkdtempSync(cache + '/build-')
  const run = (app, ...args) =>
    execFileSync(app, args, {
      cwd: dir,
      stdio: 'inherit',
      env: { ...process.env, COPYFILE_DISABLE: '1' },
    })
  function asset(file, url, sha) {
    const path = cache + '/' + file
    if (!existsSync(path))
      run(
        'curl',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '-fsSL',
        '--max-time',
        '180',
        '-o',
        dir + '/' + file,
        url,
      )
    const source = existsSync(path) ? path : dir + '/' + file
    if (createHash('sha256').update(readFileSync(source)).digest('hex') !== sha)
      throw Error('Unexpected download for ' + file)
    if (source !== path) renameSync(source, path)
    return path
  }
  try {
    const lib = asset(
      'vosk-browser-0.0.8.tgz',
      'https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz',
      'fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4',
    )
    const zip = asset(
      'english.zip',
      'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip',
      '30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498',
    )
    run('tar', '-xzf', lib, 'package/dist/vosk.js')
    run('unzip', '-q', zip)
    renameSync(dir + '/vosk-model-small-en-us-0.15', dir + '/model')
    run('tar', '-czf', 'english.tar.gz', 'model')
    renameSync(dir + '/english.tar.gz', cache + '/english-0.15.tar.gz')
    renameSync(dir + '/package/dist/vosk.js', cache + '/vosk.js')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
