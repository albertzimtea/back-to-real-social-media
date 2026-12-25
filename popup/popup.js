const DEFAULTS = { enabled: true, paused: [], hideAi: true, hidden: [] };
const $ = (id) => document.getElementById(id);
const read = () => chrome.storage.local.get(DEFAULTS);
const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

let tab;
let host = null;

function render({ enabled, paused, hideAi, hidden }) {
  const on = !!host && enabled && !paused.includes(host);
  $("site").textContent = host ?? "This page";
  $("site-toggle").checked = on;
  $("site-toggle").disabled = !host || !enabled;
  $("site-note").textContent = !host ? "Nothing to block here" : on ? "Ads are blocked" : "Ads are showing";
  $("all-toggle").checked = enabled;
  $("all-note").textContent = enabled ? "Blocking is on" : "Blocking is off";

  $("ai-toggle").checked = hideAi;
  $("ai-toggle").disabled = !enabled;
  $("ai-note").textContent = !hideAi ? "Off" : hidden.length ? "Labelled as AI on YouTube" : "Nothing hidden yet";

  $("hidden").hidden = !hideAi || !hidden.length;
  $("hidden-list").replaceChildren(...hidden.slice(0, 5).map((video) => {
    const row = document.createElement("li");
    const text = document.createElement("span");
    text.className = "text";
    text.title = video.reason;
    for (const [name, value] of [["title", video.title], ["note", video.channel]]) {
      const line = document.createElement("span");
      line.className = name;
      line.textContent = value;
      text.append(line);
    }
    const show = document.createElement("button");
    show.textContent = "Show";
    show.setAttribute("aria-label", `Show ${video.title}`);
    show.addEventListener("click", async () => {
      show.disabled = true;
      await send("allow", { id: video.id });
      render(await read());
    });
    row.append(text, show);
    return row;
  }));
}

async function apply(change) {
  await chrome.storage.local.set(change);
  render(await read());
  const result = await send("sync");
  if (!result?.ok) return void ($("site-note").textContent = "That did not work. Try again.");
  if (host) chrome.tabs.reload(tab.id);
}

$("all-toggle").addEventListener("change", (e) => apply({ enabled: e.target.checked }));
$("site-toggle").addEventListener("change", async (e) => {
  const rest = (await read()).paused.filter((h) => h !== host);
  apply({ paused: e.target.checked ? rest : [...rest, host] });
});

$("ai-toggle").addEventListener("change", (e) => apply({ hideAi: e.target.checked }));

(async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) host = url.hostname.replace(/^www\./, "");
  } catch {}
  render(await read());
})();
