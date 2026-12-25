// One source of truth: storage holds the settings, sync() makes the browser match them.
import { allow, checkKey, judge, retryNow } from "./ai.js";

const DEFAULTS = { enabled: true, paused: [], aiOn: false, aiKey: "" };
const YOUTUBE = ["*://*.youtube.com/*", "*://*.youtube-nocookie.com/*"];

const isIp = (host) => /^[\d.]+$/.test(host) || host.includes(":");
const toPattern = (host) => (isIp(host) ? `*://${host}/*` : `*://*.${host}/*`);

async function sync() {
  const { enabled, paused, aiOn, aiKey } = await chrome.storage.local.get(DEFAULTS);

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
    await chrome.scripting.registerContentScripts([
      { ...base, ...skip, id: "hide", matches: ["http://*/*", "https://*/*"], css: ["scripts/hide.css"] },
      // Runs inside the page itself, before YouTube's own code reads its data.
      { ...base, ...skip, id: "yt-data", matches: YOUTUBE, js: ["scripts/youtube-data.js"], world: "MAIN" },
      { ...base, ...skip, id: "yt-page", matches: YOUTUBE, js: ["scripts/youtube-page.js"], css: ["scripts/youtube.css"] },
      ...(aiOn && aiKey
        ? [{ ...base, ...skip, id: "yt-ai", allFrames: false, matches: ["*://www.youtube.com/*"], js: ["scripts/youtube-ai.js"] }]
        : []),
    ]);
  }

  const state = enabled ? "on" : "off";
  await chrome.action.setIcon({ path: { 16: `icons/${state}-16.png`, 32: `icons/${state}-32.png` } });
}

// Queue runs so two quick clicks never overlap.
let queue = Promise.resolve();
const queueSync = () => (queue = queue.then(sync, sync));

chrome.runtime.onInstalled.addListener(queueSync);
chrome.runtime.onStartup.addListener(queueSync);

// The key stays with the extension's own pages. Scripts on websites cannot read it.
chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

const actions = {
  sync: async () => {
    retryNow();
    await queueSync();
  },
  // Only a key that works is saved.
  key: async ({ key }) => {
    const problem = await checkKey(key);
    if (problem) return { ok: false, problem };
    await chrome.storage.local.set({ aiKey: key, aiOn: true, aiError: "" });
    await actions.sync();
  },
  judge: ({ videos }) => judge(videos),
  allow: async ({ id }) => {
    await allow(id);
    for (const tab of await chrome.tabs.query({ url: "*://www.youtube.com/*" })) {
      chrome.tabs.sendMessage(tab.id, { type: "allow", id }).catch(() => {});
    }
  },
};
const FROM_PAGES = ["judge"]; // everything else must come from the popup

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const fromPopup = sender.url?.startsWith(chrome.runtime.getURL(""));
  if (!Object.hasOwn(actions, msg?.type) || !(fromPopup || FROM_PAGES.includes(msg.type))) return;
  actions[msg.type](msg).then(
    (result) => reply(result ?? { ok: true }),
    (error) => { console.error(error); reply({ ok: false }); }
  );
  return true;
});
