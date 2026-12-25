// Runs inside Instagram's page before its own code. Instagram loads the ads for
// stories on their own, then mixes them in. This empties that answer.
(() => {
  const KEY = "xdt_injected_story_units";

  function clean(root) {
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      const ads = node[KEY];
      if (ads && typeof ads === "object") {
        ads.ad_media_items = [];
        ads.earliest_request_position = null; // never ask for more
      } else {
        stack.push(...Object.values(node));
      }
    }
  }

  const parse = JSON.parse;
  JSON.parse = function (text, reviver) {
    const data = parse.call(this, text, reviver);
    if (typeof text === "string" && text.includes(KEY)) {
      try { clean(data); } catch { /* leave the page as it is */ }
    }
    return data;
  };
})();
