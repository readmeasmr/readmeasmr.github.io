import { Controller } from '@hotwired/stimulus'
import { Turbo } from '@hotwired/turbo-rails'

export default class extends Controller {
  static targets = [
    'details',
    'original',
    'save',
    'close',
    'dialog',
    'ready',
    'message',
  ]

  disconnect() {
    this.silence()
    if (this.url) URL.revokeObjectURL(this.url)
  }

  take(file, name, script, fresh) {
    if (this.url) URL.revokeObjectURL(this.url)
    this.blob = file
    this.unsaved = fresh
    this.url = URL.createObjectURL(file)
    this.originalTarget.src = this.saveTarget.href = this.url
    this.saveTarget.download = name
    const fields = this.detailsTarget.elements
    const trailer = script === 'trailer'
    const first = script === 'first'
    fields.type.value = trailer ? 'trailer' : 'full'
    fields.processing.value = 'level'
    fields.id.value = trailer ? 'welcome' : first ? 'first-file' : ''
    fields.title.value = trailer
      ? 'Welcome to README ASMR'
      : first
        ? 'The first file'
        : ''
    fields.description.value = trailer
      ? 'Justin Bowen introduces a sleep podcast for anyone with too many tabs open.'
      : ''
    this.clear()
    this.show()
  }

  clear() {
    this.pauseMaster()
    this.readyTarget.replaceChildren()
    this.messageTarget.textContent =
      'Your original stays private. Prepare an MP3 to listen before publishing.'
  }

  saved() {
    this.unsaved = false
  }
  show() {
    this.dialogTarget.showModal()
  }
  close() {
    this.dialogTarget.close()
  }
  cancel(event) {
    if (this.busy) event.preventDefault()
  }
  silence() {
    this.pauseOriginal()
    this.pauseMaster()
  }
  pauseOriginal() {
    this.originalTarget.pause()
  }
  pauseMaster() {
    this.readyTarget.querySelector('audio')?.pause()
  }

  lock(flag) {
    this.busy = flag
    this.closeTarget.disabled = flag
    for (const control of this.detailsTarget.elements) control.disabled = flag
  }

  async prepare(event) {
    event.preventDefault()
    const fields = new URLSearchParams(new FormData(this.detailsTarget))
    this.clear()
    this.lock(true)
    this.messageTarget.textContent =
      fields.get('processing') === 'clean'
        ? 'Reducing background noise and leveling your voice locally…'
        : 'Leveling your voice locally…'
    this.pauseOriginal()
    try {
      const ctx = new OfflineAudioContext(1, 1, 44100)
      const decoded = await ctx.decodeAudioData(await this.blob.arrayBuffer())
      const pcm = new Int16Array(decoded.length)
      const mono = decoded.getChannelData(0)
      for (let i = 0; i < pcm.length; i++)
        pcm[i] = Math.max(-32768, Math.min(32767, Math.round(mono[i] * 32768)))
      const response = await fetch(this.detailsTarget.action + '?' + fields, {
        method: 'POST',
        body: pcm,
        headers: {
          'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')
            .content,
          'Content-Type': 'application/octet-stream',
          Accept: 'text/vnd.turbo-stream.html',
        },
      })
      if (!response.ok) {
        const plain = response.headers
          .get('content-type')
          ?.startsWith('text/plain')
        throw new Error(
          plain
            ? await response.text()
            : 'Could not prepare this take. Save your original and check the studio.',
        )
      }
      this.messageTarget.textContent = ''
      Turbo.renderStreamMessage(await response.text())
    } catch (error) {
      this.messageTarget.textContent = error.message
    } finally {
      this.lock(false)
    }
  }

  publishing() {
    this.lock(true)
    this.pauseMaster()
    this.messageTarget.textContent = 'Publishing your reviewed MP3…'
  }

  published(event) {
    this.lock(false)
    if (event.detail.error)
      this.messageTarget.textContent =
        'Check GitHub for the release before retrying.'
  }
}
