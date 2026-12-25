// Instagram without the endless Reels feed. Videos from people you follow stay.
(() => {
  // "Follow" next to a name means the post is from someone you do not follow.
  const FOLLOW = new Set(["Follow", "Folgen", "Seguir", "Suivre", "Segui"]);
  const oneReel = (path) => /^\/reels\/(?!audio\/)([\w-]+)\/?$/.exec(path)?.[1];

  // Where to go instead of the endless feed: the single video, or home.
  function insteadOf(path) {
    if (/^\/reels\/?$/.test(path)) return "/";
    const id = oneReel(path);
    return id ? `/p/${id}/` : null;
  }

  let leaving = false;
  function leaveFeed() {
    if (leaving) return;
    let target = insteadOf(location.pathname);
    if (!target) return;
    leaving = true;
    // If Instagram sends the single video straight back here, go home instead of looping.
    const [last, time] = (sessionStorage.getItem("no-ads-reel") ?? "").split(" ");
    if (last === target && Date.now() - time < 5000) target = "/";
    sessionStorage.setItem("no-ads-reel", `${target} ${Date.now()}`);
    location.replace(target);
  }
  leaveFeed();
  // Going back can bring this page back as it was left, so start fresh.
  addEventListener("pageshow", () => { leaving = false; });

  // Clicking a Reel opens that one video, before Instagram opens the feed.
  // Explore links to /p/ but still opens the feed, so its Reels are caught too.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const { origin, pathname } = new URL(link.href);
    if (origin !== location.origin) return;
    const inExplore = location.pathname.startsWith("/explore") && /^\/p\/[\w-]+\/?$/.test(pathname) && link.querySelector('svg[aria-label="Reel"]');
    const target = inExplore ? pathname : insteadOf(pathname);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(target);
  }, true);

  function tidy() {
    leaveFeed();
    const home = location.pathname === "/";
    for (const post of document.querySelectorAll("article")) {
      const isReel = home && [...post.querySelectorAll('a[href^="/reels/"]')].some((a) => oneReel(new URL(a.href).pathname));
      const stranger = isReel && [...post.querySelectorAll('button, [role="button"]')].some((b) => FOLLOW.has(b.textContent.trim()));
      post.toggleAttribute("data-no-ads-reel", stranger);
    }
  }
  setInterval(() => { if (!document.hidden) tidy(); }, 300);
})();
