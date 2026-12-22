# Pull requests

[Podcast PR #1](https://github.com/readmeasmr/readmeasmr.github.io/pull/1) brings the listener site and local studio into Rails. See the [release checks](rails-activeagent.md) and [voice cleanup review](studio-audio-cleanup.md).

## ActiveAgent voice features

| Merged PR | Features | Studio use | Verification |
| --- | --- | --- | --- |
| [#808 · Streaming speech input](https://github.com/activeagents/activeagent/pull/808) | Public recognizer settings, ordered partial and final transcripts, duplicate rejection and a Ruby audio stream adapter | [TeleprompterAgent](../../app/agents/teleprompter_agent.rb) provides the model path and sampling rate to the browser. | [36 tests, 117 assertions](activeagent-voice.md) and 19 GitHub checks passed. |
| [#809 · Browser speech recognition](https://github.com/activeagents/activeagent/pull/809) | Vosk adapter, local model loading, pause, resume, model reuse and stale result protection | Stimulus follows the speaker using local recognition events. Microphone audio and transcripts stay in the browser during rehearsal. | [Seven browser tests](activeagent-browser-voice.md) and 19 GitHub checks passed. |

The [Gemfile](../../Gemfile) pins [the merge containing both changes](https://github.com/activeagents/activeagent/commit/3d7a2039abe165380daab704a76941253e4dd0e3). Test recognition with the recording microphone before releasing the [trailer](../issues/studio.md).
