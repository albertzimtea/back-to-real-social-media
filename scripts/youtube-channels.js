// A button on every video that hides the whole channel for good.
(() => {
  const { all, read } = globalThis.noAdsTiles;
  const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });
  let blocked = [];

  // Some tiles only carry the channel's name, so fall back to that.
  const isBlocked = ({ channel, handle }) =>
    blocked.some((b) => (b.handle && handle ? b.handle === handle : !!channel && b.name === channel));

  function makeButton(tile) {
    const button = document.createElement("button");
    button.className = "no-ads-block";
    button.type = "button";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5.6 5.6l12.8 12.8");
    svg.append(path);
    button.append(svg);
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const video = read(tile);
      if (!video) return;
      const channel = { name: video.channel, handle: video.handle };
      await send("block", { channel });
      globalThis.noAdsToast(`Blocked ${channel.name}`, () => send("unblock", { channel }));
    });
    return button;
  }

  function paint() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    for (const tile of all()) {
      const video = read(tile);
      tile.toggleAttribute("data-no-ads-blocked", !!video && isBlocked(video));
      let button = tile.querySelector(".no-ads-block");
      if (!video?.channel) { button?.remove(); continue; }
      if (!button) {
        // Next to YouTube's own three dot menu.
        const menu = tile.querySelector('[class*="MetadataViewModelMenuButton"], #menu');
        if (!menu) continue;
        if (getComputedStyle(menu).position === "static") menu.style.position = "relative";
        tile.setAttribute("data-no-ads-tile", "");
        menu.append((button = makeButton(tile)));
      }
      const label = `Block ${video.channel}`;
      if (button.title !== label) { button.title = label; button.setAttribute("aria-label", label); }
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== "blocked") return;
    blocked = msg.blocked;
    paint();
  });

  const timer = setInterval(() => { if (!document.hidden) paint(); }, 700);
  send("blocked").then((answer) => { if (Array.isArray(answer)) { blocked = answer; paint(); } }, () => {});
})();
