# ActiveAgent PR #809

[Run speech recognition locally in the browser with a Vosk adapter](https://github.com/activeagents/activeagent/pull/809) merged into main after [#808](https://github.com/activeagents/activeagent/pull/808). The host application owns microphone access, supplies frames and receives transcript events through a callback. The module keeps the audio local.

- All seven tests passed with `node --experimental-default-type=module --test test/browser/voice.test.mjs`.
- A local integration check used vosk-browser 0.0.8 and synthetic worker messages to verify loading, frame routing and teardown.
- Gem packaging and whitespace checks passed. These tests do not measure accuracy on a physical microphone.

See the [branch](../branches/activeagent-browser-voice.md), [work item](../issues/activeagent-browser-voice.md) and [milestone](../milestones/activeagent-browser-voice.md).
