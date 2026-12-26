// Remembers which videos are AI made, so each one is only checked once.
// The checking itself happens in scripts/youtube-ai.js and thumbnails/worker.js.
const REMEMBER = 20000;

let memory;
const load = () => (memory ??= chrome.storage.local.get({ verdicts: {}, looks: {}, hidden: [], allowed: [] }));

// What is already known: { id: true (AI) or false }. Unknown videos are left out.
export const lookup = (ids) => find("verdicts", ids);
export const looked = (ids) => find("looks", ids); // the same for thumbnails

async function find(where, ids) {
  const m = await load();
  const known = {};
  for (const id of ids) {
    if (m.allowed.includes(id)) known[id] = false;
    else if (id in m[where]) known[id] = m[where][id] === 1;
  }
  return known;
}

export const learn = (videos) => remember("verdicts", "hideAi", videos);
export const learnLook = (video) => remember("looks", "hideAiThumbs", [video]);

// "by" is the switch that hid the video.
async function remember(where, by, videos) {
  const m = await load();
  for (const { id, title, channel, ai, reason } of videos) {
    m[where][id] = ai ? 1 : 0;
    if (ai && !m.allowed.includes(id)) {
      m.hidden = [{ id, title, channel, reason, by }, ...m.hidden.filter((h) => h.id !== id)].slice(0, 100);
    }
  }
  const ids = Object.keys(m[where]);
  for (const id of ids.slice(0, Math.max(0, ids.length - REMEMBER))) delete m[where][id];
  await chrome.storage.local.set({ [where]: m[where], hidden: m.hidden });
}

// "Show" in the popup: keep this video visible from now on.
export async function allow(id) {
  const m = await load();
  m.allowed = [id, ...m.allowed.filter((a) => a !== id)].slice(0, 1000);
  m.hidden = m.hidden.filter((h) => h.id !== id);
  await chrome.storage.local.set({ allowed: m.allowed, hidden: m.hidden });
}
