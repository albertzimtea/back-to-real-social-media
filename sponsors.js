// Looks up sponsor segments at SponsorBlock, a free community database.
// Only the first 4 characters of the video id's hash are sent. The answer covers
// many videos and the right one is picked here, so they never learn what you watch.
const known = new Map();

export async function segments(id) {
  if (!/^[\w-]{11}$/.test(id)) return [];
  if (known.has(id)) return known.get(id);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  const hash = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const response = await fetch(
    `https://sponsor.ajay.app/api/skipSegments/${hash.slice(0, 4)}?category=sponsor&actionType=skip`,
    { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) }
  );
  if (!response.ok && response.status !== 404) throw new Error(`SponsorBlock answered ${response.status}`);
  const videos = response.ok ? await response.json() : []; // 404 means nothing known
  const found = (videos.find((v) => v.videoID === id)?.segments ?? [])
    .filter((s) => s.category === "sponsor" && s.actionType === "skip")
    .map((s) => ({ start: s.segment[0], end: s.segment[1], length: s.videoDuration }));
  if (known.size > 200) known.clear();
  known.set(id, found);
  return found;
}
