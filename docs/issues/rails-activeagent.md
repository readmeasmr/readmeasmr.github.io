# Rails studio and listener site

- [x] Preserve the recordings, player, sleep timer, versioned enclosures and prelaunch state.
- [x] Render HTML with Rails and ReActionView. Keep a single source for the live preview and the Pages export.
- [x] Use [ActiveAgent speech sessions](activeagent-voice.md) and the [local browser runtime](activeagent-browser-voice.md). Keep microphone frames and recognition results on-device.
- [x] Use Stimulus for audio, highlighting and manual resync. Use Turbo Streams to show a session-bound preview and publish confirmation.
- [x] Port mastering, noise reduction, validation, the rain generator and publishing to Ruby.
- [ ] Recheck on the host’s microphone before releasing the trailer.

See [launch milestones](../milestones/rails-activeagent.md) and the [review](../prs/rails-activeagent.md). No separate GitHub issue was opened.
