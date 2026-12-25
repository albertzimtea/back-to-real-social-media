// Opens Instagram and X on the people you follow instead of "For you".
(() => {
  const onInstagram = location.hostname.endsWith("instagram.com");

  // Instagram has an address for it, so go there before anything is drawn.
  if (onInstagram && location.pathname === "/" && !location.search) {
    // Sent straight back? Then Instagram does not want it, so leave it.
    const last = Number(sessionStorage.getItem("no-ads-following"));
    if (Date.now() - last > 3000) {
      sessionStorage.setItem("no-ads-following", Date.now());
      location.replace("/?variant=following");
      return;
    }
  }

  const TABS = onInstagram ? 'main [role="tab"]' : '[data-testid="primaryColumn"] [role="tablist"] [role="tab"]';
  const isHome = () => location.pathname === (onInstagram ? "/" : "/home");
  let clicked = 0;

  setInterval(() => {
    if (document.hidden || !isHome()) return;
    const [forYou, following] = document.querySelectorAll(TABS);
    if (!following) return;
    forYou.setAttribute("data-no-ads-foryou", "");
    if (forYou.getAttribute("aria-selected") === "true" && Date.now() - clicked > 2000) {
      clicked = Date.now();
      following.click();
    }
  }, 200);
})();
