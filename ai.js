// Remembers which videos are AI made, so each one is only checked once.
// The checking itself happens in scripts/youtube-ai.js.
const REMEMBER = 20000;

let memory;
const load = () => (memory ??= chrome.storage.local.get({ verdicts: {}, hidden: [], allowed: [] }));

// What is already known: { id: true (AI) or false }. Unknown videos are left out.
export async function lookup(ids) {
  const m = await load();
  const known = {};
  for (const id of ids) {
    if (m.allowed.includes(id)) known[id] = false;
    else if (id in m.verdicts) known[id] = m.verdicts[id] === 1;
  }
  return known;
}

export async function learn(videos) {
  const m = await load();
  for (const { id, title, channel, ai, reason } of videos) {
    m.verdicts[id] = ai ? 1 : 0;
    if (ai && !m.allowed.includes(id)) {
      m.hidden = [{ id, title, channel, reason }, ...m.hidden.filter((h) => h.id !== id)].slice(0, 100);
    }
  }
  const ids = Object.keys(m.verdicts);
  for (const id of ids.slice(0, Math.max(0, ids.length - REMEMBER))) delete m.verdicts[id];
  await chrome.storage.local.set({ verdicts: m.verdicts, hidden: m.hidden });
}

// "Show" in the popup: keep this video visible from now on.
export async function allow(id) {
  const m = await load();
  m.allowed = [id, ...m.allowed.filter((a) => a !== id)].slice(0, 1000);
  m.hidden = m.hidden.filter((h) => h.id !== id);
  await chrome.storage.local.set({ allowed: m.allowed, hidden: m.hidden });
}
