# ActiveAgent draft PR #809

[Run speech recognition locally in the browser with a Vosk adapter](https://github.com/activeagents/activeagent/pull/809) targets [#808](https://github.com/activeagents/activeagent/pull/808) for a focused review. Neither microphone access nor network transmission of audio is part of the module. The host owns the device and receives transcript events through a callback.

- All seven tests passed with `node --experimental-default-type=module --test test/browser/voice.test.mjs`.
- A local integration check used vosk-browser 0.0.8 and synthetic worker messages to verify loading, frame routing and teardown.
- Gem packaging and whitespace checks passed. These tests do not measure accuracy on a physical microphone.

See the [branch](../branches/activeagent-browser-voice.md), [work item](../issues/activeagent-browser-voice.md) and [milestone](../milestones/activeagent-browser-voice.md).
