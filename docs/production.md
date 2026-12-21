# From microphone to podcast app

## Record a first take

1. Use Node 20 or newer, Python 3, FFmpeg and ffprobe. There are no packages to install. Run `npm run studio` and open [the local recording room](http://127.0.0.1:8290/) in Chrome. Only the script and recording interface are served locally. The site published on Pages excludes this folder.
2. Start with [the trailer](../studio/trailer.md), roughly a minute with pauses. For the pilot, select **First reading**. The studio pulls the bedtime section of [this project’s README](../README.md). Edits in the prompter last only for that tab. Save any changes separately before switching scripts.
3. Silence alerts and turn off the rain player. Put the mic a handspan away, slightly to one side. Record ten seconds of silence and a few normal lines. Play them back on headphones. Move farther back if consonants pop. For a longer session, keep a separate WAV master using your preferred recorder.
4. Choose **Record**, approve microphone access and leave a few seconds of room tone. Aim for 80–100 words a minute with a full breath between paragraphs. Say “read me dot em dee.” Pause for section breaks. When you stumble, pause and repeat the sentence for editing.
5. Stop and save the take. The browser keeps the unsaved audio in memory. Move the downloaded file into the ignored `recordings/` directory and back it up outside the repo. Edit mistakes before mastering. The studio can also display a script while you use an external recorder.

## Prepare a release

Choose the final public site address in [show.json](../show.json) before submitting the feed. Include the trailing slash. Set ownerEmail to a working, dedicated inbox you are willing to make public. Both the Git repository and live RSS are public. The organization contact is separate.

Use the actual file path and extension for your edited take. Run each command only when the named track is ready.

```sh
npm run prepare-episode -- welcome recordings/trailer.webm "Welcome to README ASMR" "Justin Bowen introduces a sleep podcast for anyone with too many tabs open." trailer

npm run prepare-episode -- first-file recordings/first.webm "The first file" "Justin reads the README for this very podcast, from pillow configuration to the last blank line." full
```

This creates an MP3 in `episodes/` and updates show.json locally. It uses two-pass loudness normalization targeting −16 LUFS with a −2 dB true peak target before encoding, 44.1 kHz mono at 96 kbps. See [Apple’s audio guidance](https://podcasters.apple.com/support/893-audio-requirements). Listen to the entire encoded file at low volume. Check the final levels and the first and last 15 seconds in particular.

```sh
ffmpeg -hide_banner -i episodes/welcome.mp3 -af ebur128=peak=true -f null -
npm test
npm run preview
```

Open [the preview](http://127.0.0.1:8288/). Check the title, credits, MP3 link and feed. Update the date in UTC before release if the edit took several days. The build rejects future dates. Keep each released slug forever, including when correcting metadata. No episode means no public feed. The rain loop never becomes an episode.

## Publish

Only stage the release files you reviewed. Pushing main publishes automatically. A public branch exposes the committed files even before merging.

```sh
git add show.json episodes/welcome.mp3
git diff --cached --stat
git commit -m "Release the README ASMR trailer"
git push origin main
```

Watch [the Pages workflow](https://github.com/readmeasmr/readmeasmr.github.io/actions/workflows/pages.yml). After success, run `npm run build && npm run verify-live`. This checks the deployed feed against the local copy, the cover, HEAD responses, audio sizes and byte ranges. A stale cache may take a few minutes. GitHub returns audio/mp3 for MP3s. The RSS enclosure declares audio/mpeg. Check directory validation before announcing the feed.

## Directory setup

- The [domain](domain.md) is configured. The first episode activates `https://readmeasmr.com/feed.xml`. Use one feed for all directories. The cover is [3000 × 3000 RGB JPEG](../web/cover.jpg). The author is Justin Bowen. The description and categories are in show.json and scripts/build.mjs.
- After the trailer is live, [test the public RSS](https://podcasters.apple.com/support/828-test-your-podcast) in Apple Podcasts and play the beginning and end. Apple requires at least one episode and publicly accessible files with [HEAD and range support](https://podcasters.apple.com/support/823-podcast-requirements).
- In [Apple Podcasts Connect](https://podcastsconnect.apple.com/), add a show with an RSS feed. Review validation, rights, contact details and availability before submitting. [Validation guide](https://podcasters.apple.com/support/829-validate-your-podcast).
- In [Spotify for Creators](https://creators.spotify.com/), select an existing show hosted somewhere else and enter the feed. [Spotify sends a verification code to the RSS inbox](https://support.spotify.com/sc-en/creators/article/claiming-your-podcast-on-spotify-for-creators/). Confirm ownership and check playback.
- Add only confirmed listening links to the website. Subsequent releases come through the same RSS feed. Save each directory URL in the launch notes.

## When the archive grows

[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) include a 1 GB published site and a soft 100 GB per month bandwidth limit. Thirty minutes at 96 kbps uses about 22 MB. Plan external media storage before nearing those limits. For external MP3s, set the episode's `url` to its stable public HTTPS address and `bytes` to the exact file length. Confirm HEAD and range support. Keep old URLs working and preserve feed and episode IDs. No application server is required.
