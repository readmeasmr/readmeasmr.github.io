# Voice cleanup review

[Podcast PR #1](rails-activeagent.md) includes the [studio controls](../branches/studio-audio-cleanup.md), Ruby processor and tests. Private takes and previews remain in ignored folders.

- Verify that Level only is the default. Changing the processing option invalidates the previous preview.
- Run the [cleanup tests](../production.md#optional-voice-cleanup), `bin/rails test` and `bin/rails site:export`.
- Compare private previews at a similar playback level. Listen for clipped syllables, changes in room tone or overly bright breaths.
- The local preparation endpoint produced a playable MP3 and removed both intermediate PCM files. No episode was published.
