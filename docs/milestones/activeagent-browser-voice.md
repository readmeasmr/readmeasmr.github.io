# On-device voice runtime

[Draft PR #809](../prs/activeagent-browser-voice.md) stacks on [Ruby voice sessions](https://github.com/activeagents/activeagent/pull/808). The browser module and local model adapter are available for integration at a pinned revision. Review the ordered event contract and lifecycle in both PRs. After both changes land, switch the app to a released gem containing them and retest the prompter with a real microphone.
