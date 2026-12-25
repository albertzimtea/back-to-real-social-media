// Runs inside YouTube's page before its own code. Takes ads, Shorts and
// Playables (games) out of the data YouTube loads, so they are never drawn.
(() => {
  const keepShorts = !!window.__noAdsKeepShorts;
  delete window.__noAdsKeepShorts;
  const PLAYER_KEYS = ["adPlacements", "adSlots", "playerAds", "adBreakHeartbeatParams"];
  const MARKERS = /"(?:adPlacements|adSlots|playerAds|adBreakHeartbeatParams|adSlotRenderer|adClientParams|brandVideoShelfRenderer|brandVideoSingletonRenderer|primetimePromoRenderer|shortsLockupViewModel|reelShelfRenderer|reelWatchEndpoint|miniGameCardViewModel)"|"TAB_SHORTS"|"\/playables/;

  // Rows and banners YouTube uses to promote Premium, films and brands.
  const isPromo = (item) => !!(
    item?.brandVideoShelfRenderer ||
    item?.brandVideoSingletonRenderer ||
    item?.primetimePromoRenderer
  );

  const isAdItem = (item) =>
    !!item && typeof item === "object" && !!(
      isPromo(item) ||
      isPromo(item.richSectionRenderer?.content) ||
      item.adSlotRenderer ||
      item.richItemRenderer?.content?.adSlotRenderer ||
      item.command?.reelWatchEndpoint?.adClientParams?.isAd
    );

  // One Short or game, however YouTube wraps it.
  const isShortOrGame = (item) => {
    const it = item?.richItemRenderer?.content ?? item;
    return !!(
      it?.shortsLockupViewModel ||
      it?.miniGameCardViewModel ||
      it?.reelItemRenderer ||
      (it?.videoRenderer ?? it?.compactVideoRenderer ?? it?.gridVideoRenderer)?.navigationEndpoint?.reelWatchEndpoint
    );
  };

  // A whole shelf of them, or their link in the side menu.
  const isUnwanted = (item) => {
    if (keepShorts || !item || typeof item !== "object") return false;
    if (isShortOrGame(item) || item.reelShelfRenderer) return true;
    const shelf = item.gridShelfViewModel ?? item.richSectionRenderer?.content?.richShelfRenderer;
    if (shelf?.contents?.some?.(isShortOrGame)) return true;
    const link = item.guideEntryRenderer ?? item.miniGuideEntryRenderer;
    return !!link && (
      link.icon?.iconType === "TAB_SHORTS" ||
      !!link.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url?.startsWith("/playables")
    );
  };

  function clean(root) {
    if (!root || typeof root !== "object") return root;
    const stack = [root];
    const seen = new Set();
    while (stack.length) {
      const node = stack.pop();
      if (seen.has(node)) continue;
      seen.add(node);
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0; i--) {
          if (isAdItem(node[i]) || isUnwanted(node[i])) node.splice(i, 1);
          else if (node[i] && typeof node[i] === "object") stack.push(node[i]);
        }
      } else {
        for (const key of PLAYER_KEYS) if (key in node) delete node[key];
        for (const key in node) {
          const value = node[key];
          if (!value || typeof value !== "object") continue;
          if (isAdItem(value)) delete node[key]; // the big banner above the home feed
          else stack.push(value);
        }
      }
    }
    return root;
  }

  const safeClean = (data) => {
    try { return clean(data); } catch { return data; }
  };

  // 1. Data loaded while you browse.
  const parse = JSON.parse;
  JSON.parse = function (text, reviver) {
    const data = parse.call(this, text, reviver);
    return typeof text === "string" && MARKERS.test(text) ? safeClean(data) : data;
  };

  const json = Response.prototype.json;
  Response.prototype.json = async function () {
    const data = await json.call(this);
    return this.url.includes("/youtubei/") ? safeClean(data) : data;
  };

  // 2. Data written into the page on first load.
  for (const name of ["ytInitialPlayerResponse", "ytInitialData"]) {
    let value = safeClean(window[name]);
    Object.defineProperty(window, name, {
      configurable: true,
      enumerable: true,
      get: () => value,
      set: (next) => { value = safeClean(next); },
    });
  }
})();
