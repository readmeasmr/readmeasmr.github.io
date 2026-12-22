# Local browser recognition

The prompter needs partial speech updates while keeping the microphone stream on the device. It must stop following immediately when the speaker pauses and ignore late results from a previous recognizer.

- [x] Accept mono floating-point audio from the application's existing worklet.
- [x] Match the [Ruby voice events](https://github.com/activeagents/activeagent/pull/808) with a type, text and increasing sequence.
- [x] Support local model load, pause, resume, stop and disposal.
- [x] Reject cross-origin model paths and test cancellation, retries and stale results with synthetic data.

Tracked in [draft PR #809](../prs/activeagent-browser-voice.md). No separate issue was opened.
