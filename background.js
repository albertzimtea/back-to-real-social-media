// One source of truth: storage holds the settings, sync() makes the browser match them.
import { allow, learn, learnLook, looked, lookup } from "./ai.js";
import * as channels from "./channels.js";
import { DEFAULTS } from "./settings.js";
import { segments } from "./sponsors.js";
import { look, prepare } from "./thumbnails.js";

const YOUTUBE = ["*://*.youtube.com/*", "*://*.youtube-nocookie.com/*"];
const WATCH = ["*://www.youtube.com/*"];
const INSTAGRAM = ["*://www.instagram.com/*"];

const isIp = (host) => /^[\d.]+$/.test(host) || host.includes(":");
const toPattern = (host) => (isIp(host) ? `*://${host}/*` : `*://*.${host}/*`);

async function sync() {
  const on = await chrome.storage.local.get(DEFAULTS);
  const { enabled, paused } = on;

  // Network rules on or off.
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: ["ads"] } : { disableRulesetIds: ["ads"] }
  );

  // Paused sites: let every request inside those pages through.
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id),
    addRules: paused.length
      ? [{
          id: 1,
          priority: 100,
          action: { type: "allowAllRequests" },
          condition: { requestDomains: paused, resourceTypes: ["main_frame"] },
        }]
      : [],
  });

  // Page scripts and styles.
  await chrome.scripting.unregisterContentScripts();
  if (enabled) {
    const base = { runAt: "document_start", allFrames: true, persistAcrossSessions: true };
    const skip = paused.length ? { excludeMatches: paused.map(toPattern) } : {};
    const add = (id, matches, names, extra) => ({
      ...base, ...skip, ...extra, id, matches,
      js: names.filter((n) => n.endsWith(".js")).map((n) => `scripts/${n}`),
      css: names.filter((n) => n.endsWith(".css")).map((n) => `scripts/${n}`),
    });
    const top = { allFrames: false };
    await chrome.scripting.registerContentScripts([
      add("hide", ["http://*/*", "https://*/*"], ["hide.css"]),
      // Runs inside the page itself, before YouTube's own code reads its data.
      add("yt-data", YOUTUBE, [...(on.noShorts ? [] : ["youtube-keep-shorts.js"]), "youtube-data.js"], { world: "MAIN" }),
      add("yt-page", YOUTUBE, ["youtube-page.js", "youtube.css"]),
      on.noShorts && add("yt-shorts", YOUTUBE, ["youtube-shorts.css"]),
      on.fourPerRow && add("yt-grid", WATCH, ["youtube-grid.css"], top),
      on.noAutoplay && add("yt-autoplay", WATCH, ["youtube-autoplay.js"], top),
      on.skipSponsors && add("yt-sponsors", YOUTUBE, ["toast.js", "toast.css", "youtube-sponsors.js"]),
      // The AI filters and channel blocking share one script that reads the tiles.
      (on.hideAi || on.hideAiThumbs || on.blockChannels) && add("yt-tiles", WATCH, [
        "youtube-tiles.js",
        ...(on.hideAi ? ["youtube-ai.js"] : []),
        ...(on.hideAiThumbs ? ["youtube-thumbs.js"] : []),
        ...(on.hideAi || on.hideAiThumbs ? ["youtube-ai.css"] : []),
        ...(on.blockChannels ? ["toast.js", "toast.css", "youtube-channels.js", "youtube-channels.css"] : []),
      ], top),
      add("ig-data", INSTAGRAM, ["instagram-data.js"], { ...top, world: "MAIN" }),
      on.noReels && add("ig-reels", INSTAGRAM, ["instagram-page.js", "instagram.css"], top),
      (on.followInstagram || on.followX) && add("following", [
        ...(on.followInstagram ? INSTAGRAM : []),
        ...(on.followX ? ["*://x.com/*", "*://twitter.com/*"] : []),
      ], ["following.js", "following.css"], top),
    ].filter(Boolean));
  }

  if (enabled && on.hideAiThumbs) prepare().catch(console.error); // not waiting for the download

  const state = enabled ? "on" : "off";
  await chrome.action.setIcon({ path: { 16: `icons/${state}-16.png`, 32: `icons/${state}-32.png` } });
}

// Queue runs so two quick clicks never overlap.
let queue = Promise.resolve();
const queueSync = () => (queue = queue.then(sync, sync));

chrome.runtime.onInstalled.addListener(async () => {
  // Left over from version 1.2, which asked Claude and needed a key.
  await chrome.storage.local.remove(["aiKey", "aiOn", "aiError", "usage"]);
  await queueSync();
});
chrome.runtime.onStartup.addListener(queueSync);

async function tellYouTube(message) {
  for (const tab of await chrome.tabs.query({ url: WATCH })) {
    chrome.tabs.sendMessage(tab.id, message).catch(() => {});
  }
}

async function changeChannel(channel, block) {
  await channels.change(channel, block);
  await tellYouTube({ type: "blocked", blocked: await channels.list() });
}

async function lookAt({ id, title, channel }) {
  const known = (await looked([id]))[id];
  if (known !== undefined) return { ai: known };
  const ai = await look(id);
  await learnLook({ id, title, channel, ai, reason: "The thumbnail looks AI made" });
  return { ai: (await looked([id]))[id] }; // "Show" may have been pressed meanwhile
}

const actions = {
  sync: queueSync,
  lookup: ({ ids }) => lookup(ids),
  learn: ({ videos }) => learn(videos),
  looked: ({ ids }) => looked(ids),
  look: ({ video }) => lookAt(video),
  model: ({ model }) => chrome.storage.local.set({ model }),
  segments: ({ id }) => segments(id),
  blocked: () => channels.list(),
  block: ({ channel }) => changeChannel(channel, true),
  unblock: ({ channel }) => changeChannel(channel, false),
  allow: async ({ id }) => {
    await allow(id);
    await tellYouTube({ type: "allow", id });
  },
};
const OWN_PAGES = ["sync", "allow", "model"]; // our scripts inside websites may ask for the rest

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const fromOwnPage = sender.url?.startsWith(chrome.runtime.getURL(""));
  if (!Object.hasOwn(actions, msg?.type) || (OWN_PAGES.includes(msg.type) && !fromOwnPage)) return;
  actions[msg.type](msg).then(
    (result) => reply(result ?? { ok: true }),
    (error) => { console.error(error); reply({ ok: false }); }
  );
  return true;
});
