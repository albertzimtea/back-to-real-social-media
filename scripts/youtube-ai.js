// Hides AI made videos on the home feed, in search and next to a video.
// 1. The title or channel says so.
// 2. YouTube's own "AI" label, which creators have to set, says so.
(() => {
  const TILES = [
    'ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
    "ytd-search ytd-video-renderer",
    "ytd-watch-next-secondary-results-renderer yt-lockup-view-model",
    "ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer",
  ].join(",");
  const AT_ONCE = 6;

  // Only wording that says the video is AI made. AI stays in capitals: "ai" is a word in other languages.
  const SAYS_AI = [
    /\b(?:AI|ai|Ai)[- ](?:[Gg]enerated|[Mm]ade|[Cc]reated|GENERATED|MADE|CREATED)\b/,
    /\b(?:[Mm]ade|[Cc]reated|[Gg]enerated|MADE|CREATED|GENERATED) (?:entirely |fully )?(?:with|by|using|WITH|BY|USING) (?:AI|Sora|Veo|Suno|Udio|Midjourney|Kling|Runway)\b/,
    /\bAI (?:[Cc]over|[Ss]ong|[Mm]usic [Vv]ideo|[Rr]emix|[Ss]hort [Ff]ilm|[Ff]ilm|[Mm]ovie|[Aa]nimation|[Tt]railer|COVER|SONG|FILM|MOVIE|TRAILER)\b/,
    /\b(?:[Hh]echo|[Cc]reado|[Gg]enerad[oa]) (?:con|por) (?:IA|AI)\b/,
    /#(?:aigenerated|madewithai|aiart|aivideo|aimusic|aifilm|aicover|aianimation)\b/i,
  ];
  // Videos about AI are not AI made.
  const ABOUT_AI = /\b(?:how to|how i|tutorial|guide|course|review|explained|why|vs|tools?|reacts?|reaction|news|detect|spot|cómo|noticias)\b/i;

  const answers = new Map(); // id -> true (AI) or false
  const busy = new Set();
  const queue = [];
  let running = 0;
  let restUntil = 0;

  function read(tile) {
    const href = tile.querySelector('a[href*="/watch?"]')?.getAttribute("href") ?? "";
    const id = /[?&]v=([\w-]{11})/.exec(href)?.[1];
    if (!id) return null;
    const heading = tile.querySelector("#video-title") ?? tile.querySelector("h3");
    const title = (heading?.getAttribute("title") || heading?.textContent || "").trim();
    const channel = (tile.querySelector('ytd-channel-name, [class*="MetadataRow"]')?.innerText ?? "").trim().split("\n")[0];
    return title ? { id, title: title.slice(0, 200), channel: channel.slice(0, 100) } : null;
  }

  const saysAi = ({ title }) => SAYS_AI.some((rule) => rule.test(title)) && !ABOUT_AI.test(title);

  // Asks YouTube for this video's badges and nothing else, well under 1 KB.
  // Sent without your cookies, so it never touches your account or history.
  let version;
  async function hasLabel(id) {
    version ??= /"INNERTUBE_CLIENT_VERSION":"([^"]+)"/.exec(document.documentElement.innerHTML)?.[1] ?? "2.20261201.00.00";
    const response = await fetch("https://www.youtube.com/youtubei/v1/next?prettyPrint=false", {
      method: "POST",
      credentials: "omit",
      headers: {
        "content-type": "application/json",
        "x-goog-fieldmask": "contents.twoColumnWatchNextResults.results.results.contents.videoPrimaryInfoRenderer(title,badges)",
      },
      body: JSON.stringify({ videoId: id, context: { client: { clientName: "WEB", clientVersion: version, hl: "en" } } }),
    });
    if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
    const parts = (await response.json()).contents?.twoColumnWatchNextResults?.results?.results?.contents ?? [];
    const info = parts.find((p) => p.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    if (!info?.title) throw new Error("No video data");
    return (info.badges ?? []).some(({ metadataBadgeRenderer: b }) =>
      b?.label === "AI" || /made with AI/i.test(b?.accessibilityData?.label ?? ""));
  }

  const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

  async function check(video) {
    let ai = saysAi(video);
    let reason = "The title says it is AI made";
    if (!ai) {
      ai = await hasLabel(video.id);
      reason = "YouTube labels it as made with AI";
    }
    answers.set(video.id, ai);
    await send("learn", { videos: [{ ...video, ai, reason }] });
  }

  function work() {
    while (running < AT_ONCE && queue.length && Date.now() > restUntil) {
      const video = queue.shift();
      running++;
      check(video)
        .catch(() => { restUntil = Date.now() + 60_000; }) // give YouTube a break
        .finally(() => { running--; busy.delete(video.id); paint(); work(); });
    }
  }

  function paint() {
    const unknown = [];
    for (const tile of document.querySelectorAll(TILES)) {
      const video = read(tile);
      // YouTube reuses tiles for new videos, so decide again every time.
      tile.toggleAttribute("data-no-ads-ai", !!video && answers.get(video.id) === true);
      if (video && !answers.has(video.id) && !busy.has(video.id)) {
        busy.add(video.id);
        unknown.push(video);
      }
    }
    return unknown;
  }

  async function scan() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    if (document.hidden) return;
    const unknown = paint();
    if (unknown.length) {
      const known = await send("lookup", { ids: unknown.map((v) => v.id) }).catch(() => ({}));
      for (const video of unknown) {
        if (typeof known?.[video.id] === "boolean") {
          answers.set(video.id, known[video.id]);
          busy.delete(video.id);
        } else queue.push(video);
      }
      paint();
    }
    work();
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== "allow") return;
    answers.set(msg.id, false);
    paint();
  });

  const timer = setInterval(scan, 700);
})();
