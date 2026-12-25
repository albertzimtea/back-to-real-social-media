# No Ads

A small extension for Dia, Chrome and other Chromium browsers. It blocks ads across the web and cleans up YouTube.

## What it does

* Blocks 163 ad servers and hides the empty boxes they leave behind
* Removes video ads and sponsored tiles on YouTube
* Removes Shorts and Playables (games) on YouTube
* Shows 4 larger videos per row on the YouTube home feed
* Hides AI made videos, judged by Claude from the thumbnail, title and channel (optional, off by default)

The popup has a switch for the current site, all sites and AI videos.

## Install

1. Download this repo (Code, then Download ZIP) and unzip it, or clone it.
2. Open `dia://extensions` or `chrome://extensions` and switch on Developer mode.
3. Choose "Load unpacked" and pick the folder.
4. Reload any tabs that were already open.

Keep the folder where it is, the browser reads the extension from there. It does not update by itself: pull the latest version, then press reload on the extension.

## Hiding AI videos

Open the popup, switch on "Hide AI videos" and paste your own [Claude API key](https://platform.claude.com/settings/keys).

* It checks videos on the home feed, in search and next to a video. Channels you open and your subscriptions page are left alone.
* The thumbnail, title and channel name of those videos are sent to Anthropic. Nothing else is.
* The key is stored unencrypted in this browser's extension storage. Websites cannot read it.
* It uses Claude Haiku 5.5 and is billed to your key. Each video is judged once, up to 2,000 new videos a day.
* It will make mistakes. The popup lists what was hidden, and "Show" brings a video back for good.

## What it cannot do

* YouTube can hold back a video for about as long as its opening ad would have run. You get a short wait instead of the ad.
* Ads inside Twitch streams, sponsored posts on Instagram and Facebook and sponsor segments read out by creators still show.
* YouTube changes often, so parts of this will break now and then.

## What is where

| File | Job |
| --- | --- |
| `background.js` | Turns everything on or off to match the popup |
| `ai.js` | Asks Claude about videos and remembers the answers |
| `rules/ads.json` | Ad servers that never get to load, built by `tools/build-rules.mjs` |
| `scripts/hide.css` | Hides empty ad boxes and sponsored items on other sites |
| `scripts/youtube-data.js` | Takes ads, Shorts and games out of YouTube's data before the page reads it |
| `scripts/youtube-page.js` | Safety net: mutes and skips a video ad that still starts |
| `scripts/youtube-ai.js` | Hides videos judged to be AI made |
| `scripts/youtube.css` | Hides what is left and sets 4 videos per row |
| `vendor/anthropic.js` | Anthropic's official library, bundled by `tools/build-claude.mjs` |

To block another ad server, add it to `tools/build-rules.mjs`, then run `npm install` and `npm run build` inside `tools`.

## License

MIT. The bundled libraries keep their own licenses, see `vendor/LICENSES.txt`.
