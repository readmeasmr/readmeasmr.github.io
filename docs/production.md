# From microphone to podcast app

## Record a first take

1. Use Ruby 4.0.10, Bundler, Git, curl, tar, unzip, FFmpeg and ffprobe. Run `bundle install`, then `bin/studio` here and open [the local recording room](http://127.0.0.1:8292/studio) in Chrome. The first launch downloads about 42 MB for [Vosk Browser](https://github.com/ccoreilly/vosk-browser) and the [small US English model](https://alphacephei.com/vosk/models). The studio checks the downloads and caches them under `tmp/voice/`. Next time you can rehearse offline. GitHub Pages serves only the listener site.
2. Choose [Trailer](../config/readings/trailer.md), **First reading** for this project's README, or **Your script** to paste text. **Edit script** changes this tab only. Save your text separately before closing.
3. Select your microphone in system or browser settings before starting. Silence alerts and turn off the rain player. Put the mic a handspan away, slightly to one side. Try a short take and listen on headphones before recording a full episode.
4. Click **Follow voice** and allow microphone access. The browser highlights recognized words and scrolls as you read. You can rehearse without saving audio. The spot may lag on whispers, names or code. Click a word to resync, or use **Restart** to return to the opening. Toggle **Following voice** off to end rehearsal. Recognition runs in your browser.
5. Choose **Record** and leave a few seconds of room tone. Aim for 80–100 words a minute. Use **Pause** to hold both the take and prompter. **Stop** releases the microphone and opens the review.
6. Choose **Save original** before closing the tab. Unsaved audio lives in browser memory. Back up the file outside Git and keep working copies under the ignored `recordings/` directory. For long sessions, use a separate WAV recorder alongside the prompter. Choose **Open take** to import an edited recording.

## Optional voice cleanup

In **Review take**, select **Clean up and level** under **Voice processing**, then choose **Prepare MP3 locally**. The studio estimates room noise from quiet passages, applies spectral noise reduction, a soft gate and gentle compression, then levels the MP3. Processing happens after capture. Monitoring, recognition and the original file are unchanged.

Listen on headphones to breaths, consonants and the last words of each line. Save the preview before changing settings. Choose **Level only** to compare, especially for an already quiet recording. Select the version you want and prepare it again before publishing. Both modes keep the original private.

[Ruby cleanup](../app/services/studio/cleanup.rb) requires at least one second of audio. It works best with a few pauses in the recording. Allow extra time for long takes. A synthetic test on the development Mac took about half the running time. The studio uses FFmpeg for final leveling and encoding.

## Review and publish from the browser

Check the title, description, type and episode ID. **Prepare MP3 locally** sends mono samples to FFmpeg on this computer. Previews stay under the ignored `tmp/masters/` directory. Audition the full MP3. **Save MP3** downloads a private copy.

**Publish to readmeasmr.com** asks for confirmation before it uploads. It uses your local Git credentials and an isolated checkout of main. Only the reviewed MP3 and updated show catalog go to the public repository. The [Pages workflow](https://github.com/readmeasmr/readmeasmr.github.io/actions/workflows/pages.yml) builds the website and RSS. Afterward, use `git pull --ff-only` on a clean main checkout before making local releases or running `bin/rails site:export site:verify`.

To replace the trailer, select **Trailer**, record or import your new take, and keep the ID `welcome`. Prepare it and check for **Replace published audio**. The feed keeps one entry, its original date and its GUID. The new MP3 gets a fresh URL. Previous URLs and Git history stay public, and downloaded copies can persist. Use a new ID for a new episode. If the catalog changed elsewhere, save the take, pull main and restart the studio before trying again.

## Prepare a release from the command line

The public contact in [show.json](../show.json) is `hello@readmeasmr.com`. Before releasing a recording, confirm this address receives mail. Podcast apps send ownership codes there. The repository and the RSS feed are public, so keep the private forwarding destination in Cloudflare only. The GitHub organization contact is separate.

Use the actual file path and extension for your edited take. Run each command only when the named track is ready.

```sh
INPUT=recordings/trailer.webm ID=welcome TITLE="Welcome to README ASMR" DESCRIPTION="Justin Bowen introduces a sleep podcast for anyone with too many tabs open." TYPE=trailer bin/rails episodes:prepare

INPUT=recordings/first.webm ID=first-file TITLE="The first file" DESCRIPTION="Justin reads the README for this very podcast, from pillow configuration to the last blank line." TYPE=full bin/rails episodes:prepare
```

Add `PROCESSING=clean` for optional noise reduction. The task creates an MP3 in `episodes/` and updates show.json locally. It uses two-pass loudness normalization targeting −16 LUFS with a −2 dB true peak target before encoding, 44.1 kHz mono at 96 kbps. See [Apple’s audio guidance](https://podcasters.apple.com/support/893-audio-requirements). Listen to the entire encoded file at low volume. Check the final levels and the first and last 15 seconds in particular.

```sh
ffmpeg -hide_banner -i episodes/welcome.mp3 -af ebur128=peak=true -f null -
bin/rails test
bin/rails server -b 127.0.0.1 -p 8288
```

Open [the preview](http://127.0.0.1:8288/). Check the title, credits, MP3 link and feed. Update the date in UTC before release if the edit took several days. The build rejects future dates. Keep each released slug forever, including when correcting metadata. No episode means no public feed. The rain loop never becomes an episode.

## Publish from the command line

Only stage the release files you reviewed. Pushing main publishes automatically. A public branch exposes the committed files even before merging.

```sh
git add show.json episodes/welcome.mp3
git diff --cached --stat
git commit -m "Release the README ASMR trailer"
git push origin main
```

Watch [the Pages workflow](https://github.com/readmeasmr/readmeasmr.github.io/actions/workflows/pages.yml). After success, run `bin/rails site:export site:verify`. This checks the deployed feed against the local copy, the cover, HEAD responses, audio sizes and byte ranges. A stale cache may take a few minutes. GitHub returns audio/mp3 for MP3s. The RSS enclosure declares audio/mpeg. Check directory validation before announcing the feed.

## Directory setup

- The [domain](domain.md) is configured. The first episode activates `https://readmeasmr.com/feed.xml`. Use one feed for all directories. The cover is [3000 × 3000 RGB JPEG](../public/cover.jpg). The author is Justin Bowen. The description and categories are in show.json and app/views/podcast/feed.xml.builder.
- After the trailer is live, [test the public RSS](https://podcasters.apple.com/support/828-test-your-podcast) in Apple Podcasts and play the beginning and end. Apple requires at least one episode and publicly accessible files with [HEAD and range support](https://podcasters.apple.com/support/823-podcast-requirements).
- In [Apple Podcasts Connect](https://podcastsconnect.apple.com/), add a show with an RSS feed. Review validation, rights, contact details and availability before submitting. [Validation guide](https://podcasters.apple.com/support/829-validate-your-podcast).
- In [Spotify for Creators](https://creators.spotify.com/), select an existing show hosted somewhere else and enter the feed. [Spotify sends a verification code to the RSS inbox](https://support.spotify.com/sc-en/creators/article/claiming-your-podcast-on-spotify-for-creators/). Confirm ownership and check playback.
- Add only confirmed listening links to the website. Subsequent releases come through the same RSS feed. Save each directory URL in the launch notes.

## When the archive grows

[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) include a 1 GB published site and a soft 100 GB per month bandwidth limit. Thirty minutes at 96 kbps uses about 22 MB. Plan external media storage before nearing those limits. For external MP3s, set the episode's `url` to its stable public HTTPS address and `bytes` to the exact file length. Confirm HEAD and range support. Keep old URLs working and preserve feed and episode IDs. No application server is required.
