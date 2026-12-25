const DEFAULTS = { enabled: true, paused: [], aiOn: false, aiKey: "", aiError: "", hidden: [] };
const $ = (id) => document.getElementById(id);
const read = () => chrome.storage.local.get(DEFAULTS);
const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

let tab;
let host = null;
let askingForKey = false;

function render({ enabled, paused, aiOn, aiKey, aiError, hidden }) {
  const on = !!host && enabled && !paused.includes(host);
  $("site").textContent = host ?? "This page";
  $("site-toggle").checked = on;
  $("site-toggle").disabled = !host || !enabled;
  $("site-note").textContent = !host ? "Nothing to block here" : on ? "Ads are blocked" : "Ads are showing";
  $("all-toggle").checked = enabled;
  $("all-note").textContent = enabled ? "Blocking is on" : "Blocking is off";

  const aiActive = aiOn && !!aiKey;
  $("ai-toggle").checked = aiActive || askingForKey;
  $("ai-toggle").disabled = !enabled;
  $("ai-note").textContent = askingForKey ? "Needs a Claude API key"
    : !aiActive ? "Off"
    : aiError || (hidden.length ? "Claude checks your YouTube feed" : "Nothing hidden yet");
  $("key-form").hidden = !askingForKey;

  $("hidden").hidden = !aiActive || !hidden.length;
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

$("ai-toggle").addEventListener("change", async (e) => {
  const state = await read();
  askingForKey = e.target.checked && !state.aiKey;
  if (askingForKey) {
    render(state);
    $("key").focus();
  } else if (state.aiKey) {
    apply({ aiOn: e.target.checked });
  } else {
    render(state);
  }
});

$("key-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = $("key").value.trim();
  if (!key) return;
  const button = e.target.querySelector("button");
  button.disabled = true;
  $("key-note").textContent = "Checking the key.";
  const result = await send("key", { key });
  button.disabled = false;
  if (!result?.ok) return void ($("key-note").textContent = result?.problem ?? "That did not work. Try again.");
  $("key").value = "";
  askingForKey = false;
  render(await read());
  if (host === "youtube.com") chrome.tabs.reload(tab.id);
});

(async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) host = url.hostname.replace(/^www\./, "");
  } catch {}
  render(await read());
})();
