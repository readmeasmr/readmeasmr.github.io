const $ = (s) => document.querySelector(s)
const dialog = $('dialog'),
  form = $('#details'),
  original = $('#original'),
  master = $('#master'),
  message = $('#message'),
  publish = $('#publish')
let blob,
  unsaved = false,
  draft
export const hasUnsaved = () => unsaved
function clearDraft() {
  draft = null
  $('#ready').hidden = true
  master.pause()
  master.removeAttribute('src')
  message.textContent =
    'Your original stays private. Prepare an MP3 to listen before publishing.'
}
export function review(file, name, key, fresh) {
  if (original.src) URL.revokeObjectURL(original.src)
  blob = file
  unsaved = fresh
  original.src = $('#save').href = URL.createObjectURL(file)
  $('#save').download = name
  $('#review').disabled = false
  const trailer = key === 'trailer'
  form.elements.processing.value = 'level'
  form.elements.type.value = trailer ? 'trailer' : 'full'
  form.elements.id.value = trailer
    ? 'welcome'
    : key === 'first'
      ? 'first-file'
      : ''
  form.elements.title.value = trailer
    ? 'Welcome to README ASMR'
    : key === 'first'
      ? 'The first file'
      : ''
  form.elements.description.value = trailer
    ? 'Justin Bowen introduces a sleep podcast for anyone with too many tabs open.'
    : ''
  clearDraft()
  dialog.showModal()
}
$('#save').onclick = () => {
  unsaved = false
}
$('#review').onclick = () => dialog.showModal()
$('#close').onclick = () => dialog.close()
dialog.onclose = () => {
  original.pause()
  master.pause()
}
original.onplay = () => master.pause()
master.onplay = () => original.pause()
form.oninput = clearDraft
async function post(url, body) {
  const result = await fetch(url, {
    method: 'POST',
    headers: { 'X-Studio': 'local' },
    body,
  })
  const data = await result.json()
  if (!result.ok) throw Error(data.error)
  return data
}
function busy(flag) {
  for (const control of form.elements) control.disabled = flag
  publish.disabled = flag
  $('#close').disabled = flag
  dialog.oncancel = flag ? (e) => e.preventDefault() : null
}
form.onsubmit = async (e) => {
  e.preventDefault()
  const fields = new URLSearchParams(new FormData(form))
  clearDraft()
  busy(true)
  const clean = fields.get('processing') === 'clean'
  message.textContent = clean
    ? 'Reducing background noise and leveling your voice locally…'
    : 'Leveling your voice locally…'
  original.pause()
  try {
    // Decode in the browser. Only mono PCM goes to the loopback encoder.
    const ctx = new OfflineAudioContext(1, 1, 44100)
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
    const pcm = new Int16Array(decoded.length)
    const mono = decoded.getChannelData(0)
    for (let i = 0; i < pcm.length; i++)
      pcm[i] = Math.max(-32768, Math.min(32767, Math.round(mono[i] * 32768)))
    draft = await post('/prepare?' + fields, pcm)
    $('#ready').hidden = false
    message.textContent =
      (clean ? 'Cleaned and leveled · ' : 'Leveled · ') +
      draft.seconds +
      ' seconds. Listen before publishing.'
    master.src = $('#download').href = '/draft/' + draft.token + '.mp3'
    $('#download').download = draft.id + (clean ? '-clean.mp3' : '.mp3')
    $('#notice').textContent =
      'Publishing makes the finished MP3 and details public in GitHub history and the RSS feed. ' +
      (draft.replace
        ? 'This replaces the audio in the existing entry. Downloads may keep the old version.'
        : 'This adds a new feed entry.')
    publish.textContent = draft.replace
      ? 'Replace published audio'
      : 'Publish to readmeasmr.com'
  } catch (error) {
    message.textContent = error.message
  } finally {
    busy(false)
  }
}
publish.onclick = async () => {
  if (
    !draft ||
    !confirm(
      (draft.replace ? 'Replace' : 'Publish') +
        ' “' +
        draft.title +
        '” publicly on readmeasmr.com, GitHub and RSS?',
    )
  )
    return
  busy(true)
  message.textContent = 'Uploading the reviewed MP3 to GitHub…'
  try {
    await post('/publish', draft.token)
    message.textContent =
      'Pushed to GitHub. Pages is building your site and feed.'
    draft = null
    $('#ready').hidden = true
  } catch (error) {
    message.textContent = error.message
  } finally {
    busy(false)
  }
}
