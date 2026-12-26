// Hides videos whose thumbnail looks AI made. The looking happens in thumbnails/worker.js,
// this picks which video is next: what is on screen first, then what is close to it.
(() => {
  const { all, read } = globalThis.noAdsTiles;
  const NEAR = 1; // how many screens ahead to look

  const looks = new Map(); // id -> true (AI) or false
  const asked = new Set();
  let busy = false;
  let restUntil = 0;

  const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

  function paint() {
    for (const tile of all()) {
      // YouTube reuses tiles for new videos, so decide again every time.
      tile.toggleAttribute("data-no-ads-thumb", looks.get(read(tile)?.id) === true);
    }
  }

  function next() {
    let best = null;
    let closest = innerHeight * NEAR;
    for (const tile of all()) {
      const box = tile.getBoundingClientRect();
      if (!box.height) continue; // already hidden
      const away = Math.max(box.top - innerHeight, -box.bottom, 0);
      if (away > closest || (best && away === closest)) continue;
      const video = read(tile);
      if (!video || looks.has(video.id)) continue;
      best = video;
      closest = away;
      if (!away) break;
    }
    return best;
  }

  async function work() {
    if (busy) return;
    busy = true;
    try {
      while (!document.hidden && Date.now() > restUntil) {
        const video = next();
        if (!video) break;
        const answer = await send("look", { video });
        if (typeof answer?.ai !== "boolean") {
          restUntil = Date.now() + 30_000; // no model yet, or no connection
          break;
        }
        if (!looks.has(video.id)) looks.set(video.id, answer.ai);
        if (answer.ai) paint();
      }
    } catch {
      restUntil = Date.now() + 30_000;
    } finally {
      busy = false;
    }
  }

  async function scan() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    if (document.hidden) return;
    // What was looked at before is hidden at once.
    const unknown = [...all()].map((tile) => read(tile)?.id).filter((id) => id && !looks.has(id) && !asked.has(id));
    if (unknown.length) {
      for (const id of unknown) asked.add(id);
      const known = await send("looked", { ids: unknown }).catch(() => ({}));
      for (const id of unknown) if (typeof known?.[id] === "boolean") looks.set(id, known[id]);
    }
    paint();
    work();
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== "allow") return;
    looks.set(msg.id, false);
    paint();
  });

  const timer = setInterval(scan, 700);
})();
