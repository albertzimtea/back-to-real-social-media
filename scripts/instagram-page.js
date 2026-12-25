// Instagram without the endless Reels feed. Videos from people you follow stay.
(() => {
  // "Follow" next to a name means the post is from someone you do not follow.
  const FOLLOW = new Set(["Follow", "Folgen", "Seguir", "Suivre", "Segui"]);
  const oneReel = (path) => /^\/reels\/(?!audio\/)([\w-]+)\/?$/.exec(path)?.[1];

  // Where to go instead of the endless feed: the single video, or home.
  function insteadOf(path) {
    if (/^\/reels\/?$/.test(path)) return "/";
    const id = oneReel(path);
    if (!id) return null;
    // If Instagram ever sends that page back here, stop instead of looping.
    const last = sessionStorage.getItem("no-ads-reel");
    if (last === id) {
      sessionStorage.removeItem("no-ads-reel");
      return "/";
    }
    return `/p/${id}/`;
  }

  let leaving = false;
  function leaveFeed() {
    const target = insteadOf(location.pathname);
    if (!target || leaving) return;
    leaving = true;
    const id = oneReel(location.pathname);
    if (id && target !== "/") sessionStorage.setItem("no-ads-reel", id);
    location.replace(target);
  }
  leaveFeed();

  // Clicking a Reel opens that one video, before Instagram opens the feed.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="/reels/"]');
    const target = link && insteadOf(new URL(link.href).pathname);
    if (!target || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sessionStorage.removeItem("no-ads-reel");
    location.assign(target);
  }, true);

  function tidy() {
    leaveFeed();
    document.documentElement.toggleAttribute("data-no-ads-explore", location.pathname.startsWith("/explore"));
    for (const post of document.querySelectorAll("article")) {
      const isReel = [...post.querySelectorAll('a[href^="/reels/"]')].some((a) => oneReel(new URL(a.href).pathname));
      const stranger = isReel && [...post.querySelectorAll('button, [role="button"]')].some((b) => FOLLOW.has(b.textContent.trim()));
      post.toggleAttribute("data-no-ads-reel", stranger);
    }
  }
  setInterval(() => { if (!document.hidden) tidy(); }, 300);
})();
