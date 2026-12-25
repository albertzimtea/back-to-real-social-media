# Back to real social media

No ads, no reels, no slop. A small extension for Dia, Chrome and other Chromium browsers. It blocks ads across the web, with extra care for social media.

## What it does

**Every website**

* Blocks 163 ad servers and hides the empty boxes they leave behind

**YouTube**

* Removes video ads and sponsored tiles
* Removes Shorts and Playables (games)
* Hides AI made videos, using the AI label YouTube makes creators set
* Shows 4 larger videos per row on the home feed

**Instagram on desktop**

* Removes the endless Reels feed. Videos from people you follow stay in your home feed, and clicking one opens just that video
* Hides suggested Reels from people you do not follow in your home feed
* Reels in Explore stay, and clicking one opens just that video
* Hides sponsored posts

The popup has a switch for the current site, all sites and AI videos.

## Install

1. Download this repo (Code, then Download ZIP) and unzip it, or clone it.
2. Open `dia://extensions` or `chrome://extensions` and switch on Developer mode.
3. Choose "Load unpacked" and pick the folder.
4. Reload any tabs that were already open.

Keep the folder where it is, the browser reads the extension from there. It does not update by itself: pull the latest version, then press reload on the extension.

## Hiding AI videos

No key, no account and no model. It checks videos on the home feed, in search and next to a video, in two steps:

1. The title says it is AI made, for example "AI cover" or "Made with AI". Tutorials and news about AI stay.
2. YouTube's own label, "Content was made with AI", is on the video. This asks YouTube for under 1 KB per video, without your cookies.

It cannot look at a thumbnail and tell. An AI video that nobody labelled still shows. The popup lists what was hidden, and "Show" brings a video back for good. Channels you open and your subscriptions page are left alone.

## What it cannot do

* YouTube can hold back a video for about as long as its opening ad would have run. You get a short wait instead of the ad.
* Ads inside Twitch streams, sponsored posts on Facebook and sponsor segments read out by creators still show.
* The AI filter only works on YouTube for now.
* YouTube and Instagram change often, so parts of this will break now and then.

## What is where

| File | Job |
| --- | --- |
| `background.js` | Turns everything on or off to match the popup |
| `ai.js` | Remembers which videos are AI made |
| `rules/ads.json` | Ad servers that never get to load, built by `tools/build-rules.mjs` |
| `scripts/hide.css` | Hides empty ad boxes and sponsored items on other sites |
| `scripts/youtube-data.js` | Takes ads, Shorts and games out of YouTube's data before the page reads it |
| `scripts/youtube-page.js` | Safety net: mutes and skips a video ad that still starts |
| `scripts/youtube-ai.js` | Finds and hides AI made videos |
| `scripts/instagram-page.js`, `scripts/instagram.css` | Everything for Instagram |
| `scripts/youtube.css` | Hides what is left and sets 4 videos per row |

To block another ad server, add it to `tools/build-rules.mjs`, then run `node tools/build-rules.mjs`.

## License

MIT
