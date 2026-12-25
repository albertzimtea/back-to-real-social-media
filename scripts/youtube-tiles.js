// Finds video tiles on the home feed, in search and next to a video.
// Shared by the AI filter and channel blocking.
globalThis.noAdsTiles = {
  all: () => document.querySelectorAll([
    'ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
    "ytd-search ytd-video-renderer",
    "ytd-watch-next-secondary-results-renderer yt-lockup-view-model",
    "ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer",
  ].join(",")),

  read(tile) {
    const href = tile.querySelector('a[href*="/watch?"]')?.getAttribute("href") ?? "";
    const id = /[?&]v=([\w-]{11})/.exec(href)?.[1];
    if (!id) return null;
    const heading = tile.querySelector("#video-title") ?? tile.querySelector("h3");
    const title = (heading?.getAttribute("title") || heading?.textContent || "").trim();
    const channel = (tile.querySelector('ytd-channel-name, [class*="MetadataRow"]')?.textContent ?? "").trim().split("\n")[0].trim();
    const link = tile.querySelector('a[href^="/@"], a[href^="/channel/"]')?.getAttribute("href") ?? "";
    const handle = decodeURIComponent(/^\/(@[^/?]+|channel\/[\w-]+)/.exec(link)?.[1] ?? "");
    return title ? { id, title: title.slice(0, 200), channel: channel.slice(0, 100), handle } : null;
  },
};
