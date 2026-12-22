# README ASMR

A sleep podcast by Justin Bowen. [Listen to the rain](https://readmeasmr.com/) or [suggest a README](https://github.com/readmeasmr/readmeasmr.github.io/issues/new?template=suggest.md).

## Getting started

Find a comfortable place for your head. The left side of the pillow is supported. So is the right. If you prefer to lie on your back, you can leave everything exactly as it is.

The only thing you need to install is a little distance between yourself and the screen. A few inches will do. When you’re ready, you can close your eyes.

## Usage

Each reading begins with a file called README dot M D. It’s usually the first thing you see when you open a software project. Someone has taken the time to leave a light on for the next person who comes along.

Sometimes they start with a story. Sometimes they start with a list of things you need before you can begin. Tonight you can let each item in that list go by. Everything we need is already here.

## Configuration

The default setting is a single voice. Turn it down until you can still hear the words, even if you miss one every now and then.

There’s a little moon beside the player. Choose ten minutes, twenty minutes, half an hour, or an hour. If you fall asleep before the timer runs out, it will take care of the rest.

## Frequently asked questions

### What happens if I lose my place?

The file will still be here tomorrow. You can start at the beginning, start in the middle, or simply let the rain play.

### Do I need to know how to write code?

No. When you hear an unfamiliar word, you can listen to the shape of it. A little rise in the middle. A softer sound at the end. Then a space before the next one.

### How will I know when it’s finished?

There’s a last line in every file. Sometimes there’s a little blank space underneath it, just enough room for one more thought.

For tonight, let’s leave that space empty.

## Project links

[Recording and publishing](docs/production.md) · [Launch checklist](docs/milestones/launch.md) · [Rails views](app/views/podcast) · [Voice integration](docs/prs/rails-activeagent.md)

## Run the studio

Use the Ruby version in `.ruby-version`, Bundler, Git, curl, tar, unzip and FFmpeg with ffprobe.

```sh
bundle install
bin/studio
```

Open [the recording room](http://127.0.0.1:8292/studio) or [the listener preview](http://127.0.0.1:8292/). The first studio launch verifies and caches the English model. Once cached, rehearsal and recording work offline.

Rails renders ERB through ReActionView and Herb. Stimulus handles playback, recording and alignment. ActiveAgent configures speech recognition and runs the model in the browser. Turbo Streams update the private preview and publication status. Only the reviewed MP3 and episode metadata are published after explicit confirmation.

```sh
bin/rails test
bundle exec herb analyze app/views
RAILS_ENV=production SECRET_KEY_BASE_DUMMY=1 bin/rails site:export
```

GitHub Pages serves the listener export from `dist/`. The studio is limited to loopback in development. The versioned `show.json` catalog is the source for the page and RSS. The [production guide](docs/production.md) covers releasing and replacing episodes.
