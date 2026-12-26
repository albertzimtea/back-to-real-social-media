# Back to real social media

No ads, no reels, no slop. A small extension for Dia, Chrome and other Chromium browsers. It blocks ads across the web, with extra care for social media.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/popup-dark.png">
  <img src="docs/popup-light.png" alt="The popup on youtube.com, with a switch for each YouTube feature and the other sites folded below">
</picture>

## What it does

**Every website**

* Blocks 163 ad servers and hides the empty boxes they leave behind

**YouTube**

* Removes video ads, sponsored tiles and YouTube's own promo rows for Premium
* Skips sponsor segments inside videos, with an Undo button
* Removes Shorts and Playables (games)
* Hides AI made videos, using the AI label YouTube makes creators set
* Hides videos with an AI made thumbnail, by looking at the picture on your own computer (off until you switch it on)
* Adds a button to every video that blocks the whole channel
* Turns off autoplay
* Shows 4 larger videos per row on the home feed

**Instagram on desktop**

* Opens on the people you follow instead of "For you"
* Removes the endless Reels feed. Clicking a Reel opens just that video, also in Explore
* Hides sponsored posts and removes the ads between stories

**X**

* Opens on the people you follow instead of "For you" and hides "Who to follow"
* Hides promoted posts

Every feature has its own switch in the popup. You can also pause the extension on one site or everywhere.

## Install

1. Download this repo (Code, then Download ZIP) and unzip it, or clone it.
2. Open `dia://extensions` or `chrome://extensions` and switch on Developer mode.
3. Choose "Load unpacked" and pick the folder.
4. Reload any tabs that were already open.

Keep the folder where it is, the browser reads the extension from there. To update, pull the latest version and open the popup once. The extension restarts itself on the new files.

## Hiding AI videos

No key and no account. There are two switches, and the popup lists what they hid. "Show" brings a video back for good. Channels you open and your subscriptions page are left alone.

**No AI videos** checks videos on the home feed, in search and next to a video, in two steps:

1. The title says it is AI made, for example "AI cover" or "Made with AI". Tutorials and news about AI stay.
2. YouTube's own label, "Content was made with AI", is on the video. This asks YouTube for under 1 KB per video, without your cookies.

**No AI thumbnails** looks at the picture itself. It is off at first, because it needs a 199 MB download from Hugging Face, once. After that everything runs on your computer and no picture is sent anywhere.

It looks at every thumbnail twice, whole and cropped, and only hides the video if it is at least 99% sure both times. In a test on 233 thumbnails:

| Thumbnails | Hidden |
| --- | --- |
| Videos YouTube labels as AI | 27 of 51 |
| Videos from before AI pictures, at least 5 years old | 0 of 61 |
| Recent videos without a label | 17 of 120 |

The 99% was chosen on these same pictures, so expect a few more mistakes in real life. Good to know:

* It goes by the thumbnail only. A real video with an AI made thumbnail is hidden too.
* Stills from films, anime and music videos are where it came closest to a mistake.
* It takes about a second per video on a recent Mac, starting with what is on screen, so a video can show first and then disappear.
* It uses up to half your processor and about 1 GB of memory while it looks, and gives the memory back after 3 quiet minutes.

## Skipping sponsors

The times come from [SponsorBlock](https://sponsor.ajay.app), a free database filled in by viewers. The extension sends the first 4 characters of a scrambled video id and gets back a list of many videos, so SponsorBlock never learns which one you watch. If nobody has marked a video yet, its sponsor plays.

## What it cannot do

* YouTube can hold back a video for about as long as its opening ad would have run. You get a short wait instead of the ad.
* Ads inside Twitch streams and sponsored posts on Facebook still show.
* The AI filter only works on YouTube for now.
* YouTube and Instagram change often, so parts of this will break now and then.

## What is where

| File | Job |
| --- | --- |
| `background.js` | Turns everything on or off to match the popup |
| `settings.js` | Every switch and what is on from the start |
| `thumbnails.js`, `thumbnails/` | Look at a thumbnail and tell if it is AI made |
| `vendor/onnxruntime/` | Runs the picture model, by Microsoft |
| `ai.js`, `channels.js`, `sponsors.js` | Remember AI videos and blocked channels, look up sponsor times |
| `popup/` | The popup |
| `rules/ads.json` | Ad servers that never get to load, built by `tools/build-rules.mjs` |
| `scripts/hide.css` | Hides empty ad boxes and sponsored posts |
| `scripts/youtube-*` | One file per YouTube feature |
| `scripts/instagram-*` | Removes ads between stories and the endless Reels feed |
| `scripts/following.*` | Opens Instagram and X on the people you follow |

To block another ad server, add it to `tools/build-rules.mjs`, then run `node tools/build-rules.mjs`.

## License

MIT

The thumbnail check uses [ai-image-detector-deploy](https://huggingface.co/haywoodsloan/ai-image-detector-deploy) by Sloan Haywood (Apache 2.0) in a [version for browsers](https://huggingface.co/SoldadoXara/ai-image-detector-deploy-ONNX), and [ONNX Runtime](https://github.com/microsoft/onnxruntime) by Microsoft (MIT).

Sponsor times are SponsorBlock data, used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
