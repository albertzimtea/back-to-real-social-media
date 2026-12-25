// Jumps past sponsor segments. The times come from sponsors.js.
(() => {
  let current = null; // the video id
  let segments = [];
  let retryAt = 0;

  function playingId() {
    if (location.pathname === "/watch") {
      // YouTube changes the address before the video, so wait for both to agree.
      const id = new URLSearchParams(location.search).get("v");
      return document.querySelector("ytd-watch-flexy")?.getAttribute("video-id") === id ? id : null;
    }
    return /^\/embed\/([\w-]{11})/.exec(location.pathname)?.[1] ?? null;
  }

  async function load(id) {
    current = id;
    segments = [];
    if (!id) return;
    const found = await chrome.runtime.sendMessage({ type: "segments", id }).catch(() => null);
    if (current !== id) return;
    if (Array.isArray(found)) segments = found;
    else { current = null; retryAt = Date.now() + 30_000; }
  }

  function check() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    const id = playingId();
    if (id !== current && (!id || Date.now() > retryAt)) load(id);
    if (!segments.length) return;

    const player = document.querySelector("#movie_player");
    const video = player?.querySelector("video");
    if (!video || video.paused || !Number.isFinite(video.duration) || player.matches(".ad-showing, .ad-interrupting")) return;

    const now = video.currentTime;
    const hit = segments.find((s) =>
      !s.keep && now >= s.start && now < s.end - 0.5 &&
      // The video was edited after the times were sent in.
      !(s.length && Math.abs(s.length - video.duration) > 2));
    if (!hit) return;
    video.currentTime = Math.min(hit.end, video.duration);
    globalThis.noAdsToast("Skipped a sponsor", () => {
      hit.keep = true;
      video.currentTime = hit.start;
    }, player);
  }

  const timer = setInterval(check, 200);
})();
