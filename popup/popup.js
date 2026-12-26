import { DEFAULTS, FEATURES } from "../settings.js";

// Newer files in the folder than the ones running? Then restart on those.
const files = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
if (files.version !== chrome.runtime.getManifest().version) chrome.runtime.reload();

const $ = (id) => document.getElementById(id);
const read = () => chrome.storage.local.get({ ...DEFAULTS, hidden: [], blocked: [], model: null });
const send = (type, data) => chrome.runtime.sendMessage({ type, ...data });

let tab;
let host = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function icon(name, className) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.append(use);
  return svg;
}

// A line that folds open. Only one is open at a time.
function group(id, iconName, title) {
  const details = el("details");
  details.id = id;
  details.name = "group";
  const summary = el("summary");
  const count = el("span", "count");
  summary.append(icon(iconName), el("span", "title", title), count, icon("chevron", "chevron"));
  details.append(summary);
  $("groups").append(details);
  return { details, count };
}

// One hidden video or blocked channel, with a button that brings it back.
function item({ title, note, hint, image, action, run }) {
  const row = el("li");
  if (image) {
    const img = el("img");
    img.src = image;
    img.alt = "";
    row.append(img);
  }
  const text = el("span", "text");
  text.title = hint ?? title;
  text.append(el("span", "title", title));
  if (note) text.append(el("span", "note", note));
  const button = el("button", "", action);
  button.setAttribute("aria-label", `${action} ${title}`);
  button.addEventListener("click", async () => {
    button.disabled = true;
    await run();
    render(await read());
  });
  row.append(text, button);
  return row;
}

const sites = Object.entries(FEATURES).map(([name, { hosts, switches }]) => {
  const { details, count } = group(name, name, name);
  const inputs = Object.entries(switches).map(([key, title]) => {
    const row = el("label", "row");
    const input = el("input");
    input.type = "checkbox";
    input.id = key;
    input.setAttribute("role", "switch");
    input.addEventListener("change", () => apply({ [key]: input.checked }, hosts));
    const text = el("span", "text");
    const note = el("span", "note");
    note.hidden = true;
    text.append(el("span", "title", title), note);
    row.append(text, input);
    details.append(row);
    return input;
  });
  return { details, count, inputs, hosts };
});

const lists = {
  hidden: group("hidden", "hidden", "Hidden AI videos"),
  blocked: group("blocked", "blocked", "Blocked channels"),
};
for (const list of Object.values(lists)) list.details.append((list.ul = el("ul")));

function fill({ details, count, ul }, items, rows) {
  details.hidden = !items.length;
  count.textContent = items.length;
  ul.replaceChildren(...rows.map(item));
}

// The thumbnail check needs a model. Say so before the switch goes on, and how far the download is.
function showModel({ hideAiThumbs: on, model }) {
  const note = $("hideAiThumbs").closest(".row").querySelector(".note");
  note.hidden = model?.state === "ready";
  note.textContent = !on ? "Downloads 199 MB once"
    : model?.state === "failed" ? "Did not load, switch it off and on"
    : `Downloading, ${model?.percent ?? 0}%`;
}

function render(settings) {
  const { enabled, paused, hidden, blocked } = settings;
  const on = !!host && enabled && !paused.includes(host);
  $("site").textContent = host ?? "This page";
  $("site-toggle").checked = on;
  $("site-toggle").disabled = !host || !enabled;
  $("site-note").textContent = !host ? "Nothing to block here" : on ? "Ads are blocked" : "Ads are showing";
  $("all-toggle").checked = enabled;

  for (const { count, inputs } of sites) {
    for (const input of inputs) {
      input.checked = settings[input.id];
      input.disabled = !enabled;
    }
    const active = enabled ? inputs.filter((input) => input.checked).length : 0;
    count.textContent = active ? `${active} on` : "Off";
  }

  showModel(settings);

  const shown = hidden.filter((video) => settings[video.by ?? "hideAi"]);
  fill(lists.hidden, shown, shown.map((video) => ({
    title: video.title, note: video.channel, hint: `${video.title}\n${video.reason}`,
    image: `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
    action: "Show", run: () => send("allow", { id: video.id }),
  })));
  fill(lists.blocked, settings.blockChannels ? blocked : [], blocked.map((channel) => ({
    title: channel.name, action: "Unblock", run: () => send("unblock", { channel }),
  })));
}

async function apply(change, hosts = [host]) {
  await chrome.storage.local.set(change);
  render(await read());
  const result = await send("sync");
  if (!result?.ok) return void ($("site-note").textContent = "That did not work. Try again.");
  if (host && hosts.includes(host)) chrome.tabs.reload(tab.id);
}

chrome.storage.onChanged.addListener(async (changes) => {
  if (changes.model) showModel(await read());
});
$("all-toggle").addEventListener("change", (e) => apply({ enabled: e.target.checked }));
$("site-toggle").addEventListener("change", async (e) => {
  const rest = (await read()).paused.filter((h) => h !== host);
  apply({ paused: e.target.checked ? rest : [...rest, host] });
});

[tab] = await chrome.tabs.query({ active: true, currentWindow: true });
try {
  const url = new URL(tab.url);
  if (/^https?:$/.test(url.protocol)) host = url.hostname.replace(/^www\./, "");
} catch {}
if (host && tab.favIconUrl) {
  $("site-icon").addEventListener("load", () => { $("site-icon").hidden = false; $("site-globe").remove(); });
  $("site-icon").src = tab.favIconUrl;
}
for (const { details, hosts } of sites) details.open = hosts.includes(host);
render(await read());
