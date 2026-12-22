# Rails recording workflow

1. Rehearse locally with [browser recognition](activeagent-browser-voice.md). Confirm the [voice event contract](activeagent-voice.md) and resync after a pause.
2. Run the Ruby, Herb and Pages checks in the [review notes](../prs/rails-activeagent.md). Verify the export excludes the studio, speech model, raw audio and previews.
3. When a published ActiveAgent gem contains both merged changes, move the pin to that version. Recheck playback and model loading.
4. Follow the [launch checklist](launch.md) for the first public take. Deploying the Rails application code does not approve an episode.
