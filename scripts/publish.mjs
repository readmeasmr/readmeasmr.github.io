import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  constants,
  statSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

export const remote = 'https://github.com/readmeasmr/readmeasmr.github.io.git'
export function publishDraft(draft, repository = remote) {
  const dir = mkdtempSync(join(tmpdir(), 'readmeasmr-release-'))
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      timeout: 120000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  try {
    // Commit only the reviewed master and catalog. Never stage the working tree.
    git('clone', '--quiet', '--depth', '1', '--branch', 'main', repository, '.')
    const show = JSON.parse(readFileSync(join(dir, 'show.json'), 'utf8'))
    assert(
      show.ownerEmail === 'hello@readmeasmr.com',
      'Configure the show inbox before publishing.',
    )
    assert(
      show.base === 'https://readmeasmr.com/',
      'Unexpected publication domain.',
    )
    const { id, title, type, description, seconds } = draft
    const old = show.episodes.find((e) => e.id === id)
    assert(
      JSON.stringify(old) === draft.previous,
      'This episode changed. Save the take, pull main, restart the studio and review again.',
    )
    const media = old ? id + '-' + draft.token.slice(0, 10) : id
    const path = 'episodes/' + media + '.mp3'
    assert(
      statSync(draft.file).size < 95000000,
      'Use external media storage for MP3s over 95 MB.',
    )
    mkdirSync(join(dir, 'episodes'), { recursive: true })
    copyFileSync(draft.file, join(dir, path), constants.COPYFILE_EXCL)
    const episode = {
      id,
      title,
      type,
      description,
      seconds,
      date: old?.date || new Date().toISOString(),
      media,
    }
    if (old && !old.url)
      episode.previousMedia = [
        ...(old.previousMedia || []),
        old.media || old.id,
      ]
    if (old) show.episodes[show.episodes.indexOf(old)] = episode
    else show.episodes.unshift(episode)
    writeFileSync(join(dir, 'show.json'), JSON.stringify(show, null, 2) + '\n')
    git('add', '--', path, 'show.json')
    git(
      '-c',
      'user.name=Justin Bowen',
      '-c',
      'user.email=903532+TonsOfFun@users.noreply.github.com',
      'commit',
      '-m',
      (old ? 'Replace audio for ' : 'Publish ') + id,
    )
    git('push', 'origin', 'HEAD:main')
    return show
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}
