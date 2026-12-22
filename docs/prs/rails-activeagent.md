# Rails and local ActiveAgent voice review

[Branch](../branches/rails-activeagent.md) · [Work items](../issues/rails-activeagent.md) · [Milestone](../milestones/rails-activeagent.md)

The listener site and RSS use Rails views with an explicit export list for Pages. The local-only studio uses Stimulus and Turbo Streams. The episode catalog remains in Git. Browser recognition uses a verified local model through the ActiveAgent runtime. FFmpeg handles audio encoding. The optional gate, denoiser and compressor are plain Ruby.

## Upstream work

- [ActiveAgent #808](activeagent-voice.md) introduces Ruby voice configuration, ordered recognition events and streamed audio input.
- [ActiveAgent #809](activeagent-browser-voice.md) adds the JavaScript session and Vosk adapter. The Gemfile pins the combined revision. Both draft PRs passed 19 checks each.

## Review steps

- Run `bin/rails test`, `bin/rails zeitwerk:check` and `bundle exec herb analyze app/views`.
- Run `RAILS_ENV=production SECRET_KEY_BASE_DUMMY=1 bin/rails site:export`. Check the import map and public assets in dist.
- Use `bin/studio`. Test script selection, clicking a word, rehearsal, recording, pause, resume, stop and local review. Changing any episode field must invalidate the preview. Publishing requires a separate confirmation.
- A simulated mic reached the final line, paused and resumed, and produced a seekable preview. Git publication tests used isolated local repositories. The hardware microphone and public upload remain for the first release.
