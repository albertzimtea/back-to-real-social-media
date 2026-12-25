// Finds videos on the home feed, in search and next to a video, and hides the
// ones the background script says are AI made.
(() => {
  const TILES = [
    'ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
    "ytd-search ytd-video-renderer",
    "ytd-watch-next-secondary-results-renderer yt-lockup-view-model",
    "ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer",
  ].join(",");

  const answers = new Map(); // id -> true (AI) or false
  const pending = new Set();
  const retryAt = new Map();

  function read(tile) {
    const href = tile.querySelector('a[href*="/watch?"]')?.getAttribute("href") ?? "";
    const id = /[?&]v=([\w-]{11})/.exec(href)?.[1];
    if (!id) return null;
    const heading = tile.querySelector("#video-title") ?? tile.querySelector("h3");
    const title = (heading?.getAttribute("title") || heading?.textContent || "").trim();
    const channel = (tile.querySelector('ytd-channel-name, [class*="MetadataRow"]')?.innerText ?? "").trim().split("\n")[0];
    return title ? { id, title: title.slice(0, 200), channel: channel.slice(0, 100) } : null;
  }

  function scan() {
    if (document.hidden) return;
    const ask = [];
    for (const tile of document.querySelectorAll(TILES)) {
      const video = read(tile);
      // YouTube reuses tiles for new videos, so decide again every time.
      tile.toggleAttribute("data-no-ads-ai", !!video && answers.get(video.id) === true);
      if (!video || answers.has(video.id) || pending.has(video.id) || retryAt.get(video.id) > Date.now()) continue;
      pending.add(video.id);
      ask.push(video);
    }
    // Small groups, so the first answers arrive early.
    for (let i = 0; i < ask.length; i += 8) request(ask.slice(i, i + 8));
  }

  async function request(videos) {
    let result = {};
    try {
      result = (await chrome.runtime.sendMessage({ type: "judge", videos })) ?? {};
    } catch {
      if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    }
    for (const { id } of videos) {
      pending.delete(id);
      if (typeof result[id] === "boolean") answers.set(id, result[id]);
      else retryAt.set(id, Date.now() + 60_000);
    }
    scan();
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== "allow") return;
    answers.set(msg.id, false);
    scan();
  });

  const timer = setInterval(scan, 700);
})();
