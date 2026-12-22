# Streaming speech input

A speech recognizer revises its most recent words. Appending each revision to a transcript duplicates text. Sending every revision to an agent can also trigger repeated interactions.

- [x] Model partial and final results separately and reject replayed sequences.
- [x] Configure a recognizer without exposing prompt settings or provider credentials to browser code.
- [x] Test the lifecycle of a decoder that consumes audio chunks in Ruby, including cleanup on failure.
- [x] Review and merge the [upstream proposal](../prs/activeagent-voice.md).
