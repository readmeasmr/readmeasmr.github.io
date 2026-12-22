# Voice cleanup review

No pull request opened. The [local branch](../branches/studio-audio-cleanup.md) contains the studio controls, processor and test. Audio and the Python environment remain in ignored folders.

- Verify that Level only is the default. Changing the processing option invalidates the previous preview.
- Run the [cleanup tests](../production.md#optional-voice-cleanup), `bin/rails test` and `bin/rails site:export`.
- Compare private previews at a similar playback level. Listen for clipped syllables, changes in room tone or overly bright breaths.
- The local preparation endpoint produced a playable MP3 and removed both intermediate PCM files. No episode was published.
