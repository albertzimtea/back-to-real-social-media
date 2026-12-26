// Starts the page that looks at thumbnails, only when it is needed.
// The looking itself happens in thumbnails/worker.js.
const RETRY = 10 * 60_000; // after a failed download, so a broken one never repeats all day

let starting;

async function open() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: "thumbnails/page.html",
    reasons: ["WORKERS"],
    justification: "Runs the model that recognizes AI made thumbnails",
  });
}

async function ask(job, id) {
  await (starting ??= open().finally(() => { starting = undefined; }));
  return chrome.runtime.sendMessage({ to: "thumbnails", job, id });
}

// Fetches the model once, as soon as the switch goes on.
export async function prepare() {
  const { model } = await chrome.storage.local.get("model");
  if (model?.state !== "ready") await ask("prepare");
}

export async function look(id) {
  if (!/^[\w-]{11}$/.test(id)) throw new Error("Not a video id");
  const { model } = await chrome.storage.local.get("model");
  if (model?.state === "failed" && Date.now() - model.at < RETRY) throw new Error("The model did not load, waiting a bit");
  const answer = await ask("look", id);
  if (!answer?.ok) throw new Error("Could not look at the thumbnail");
  return answer.ai;
}
