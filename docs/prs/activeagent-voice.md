# ActiveAgent streaming speech input

[Draft PR 808](https://github.com/activeagents/activeagent/pull/808) targets main from [codex/voice-sessions](../branches/activeagent-voice.md). It implements [streaming speech input](../issues/activeagent-voice.md) for the [voice milestone](../milestones/activeagent-voice.md).

- `voice_with` declares a public recognizer and exposes only its provider, model and sample rate through `voice_options`.
- `voice_session` accepts partial and final transcript events, ignores repeated sequence numbers and discards pending text on finish or cancellation.
- `stream_voice` passes audio chunks to a caller-supplied Ruby recognizer and always closes the decoder.

Ruby 4.0.10 and Rails 8.1 passed 36 tests with 117 assertions across voice, output streaming and release features. RuboCop found no offenses in the five changed Ruby files. The decoder tests use synthetic fixtures.
