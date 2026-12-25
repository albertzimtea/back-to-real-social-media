// Hides AI made videos on the home feed, in search and next to a video.
// 1. The title or channel says so.
// 2. YouTube's own "AI" label, which creators have to set, says so.
(() => {
  const { all, read } = globalThis.noAdsTiles;
  const AT_ONCE = 6;
  const TRIES = 3;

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
  const failed = new Map(); // id -> how often its check went wrong
  const queue = [];
  let running = 0;
  let restUntil = 0;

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
    if (response.status === 429 || response.status === 403) restUntil = Date.now() + 60_000; // give YouTube a break
    if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
    const parts = (await response.json()).contents?.twoColumnWatchNextResults?.results?.results?.contents ?? [];
    const info = parts.find((p) => p.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    if (!info?.title) throw new Error("No video data");
    return (info.badges ?? []).some(({ metadataBadgeRenderer: b }) =>
      b?.label === "AI" || /made with AI/i.test(b?.accessibilityData?.label ?? ""));
  }

  const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

  // Not waiting for the answer: remembering it must never hold up the page.
  function decide(video, ai, reason) {
    answers.set(video.id, ai);
    busy.delete(video.id);
    send("learn", { videos: [{ ...video, ai, reason }] }).catch(() => {});
  }

  async function check(video) {
    try {
      decide(video, await hasLabel(video.id), "YouTube labels it as made with AI");
    } catch {
      // One odd video must not stop the others. Try it again later, then let it be.
      const times = (failed.get(video.id) ?? 0) + 1;
      failed.set(video.id, times);
      if (times >= TRIES) {
        busy.delete(video.id);
        answers.set(video.id, false);
      } else setTimeout(() => queue.push(video), 5000);
    }
  }

  function work() {
    while (running < AT_ONCE && queue.length && Date.now() > restUntil) {
      running++;
      check(queue.shift()).finally(() => { running--; paint(); work(); });
    }
  }

  function paint() {
    for (const tile of all()) {
      // YouTube reuses tiles for new videos, so decide again every time.
      tile.toggleAttribute("data-no-ads-ai", answers.get(read(tile)?.id) === true);
    }
  }

  // Only scan() may call this: whatever it returns still has to be checked.
  function takeNew() {
    const found = [];
    for (const tile of all()) {
      const video = read(tile);
      if (!video || answers.has(video.id) || busy.has(video.id)) continue;
      busy.add(video.id);
      found.push(video);
    }
    return found;
  }

  async function scan() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
    if (document.hidden) return;
    paint();
    const unknown = takeNew();
    if (unknown.length) {
      const known = await send("lookup", { ids: unknown.map((v) => v.id) }).catch(() => ({}));
      for (const video of unknown) {
        if (typeof known?.[video.id] === "boolean") {
          answers.set(video.id, known[video.id]);
          busy.delete(video.id);
        } else if (saysAi(video)) decide(video, true, "The title says it is AI made");
        else queue.push(video);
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
