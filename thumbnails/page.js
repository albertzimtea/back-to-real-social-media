// A page nobody sees. It keeps the worker with the picture model alive while there is something to look at,
// and closes itself after a few quiet minutes to give the memory back.
const QUIET = 3 * 60_000;

const worker = new Worker("worker.js", { type: "module" });
const waiting = new Map(); // number -> reply
let count = 0;
let timer;

function rest() {
  clearTimeout(timer);
  if (!waiting.size) timer = setTimeout(() => window.close(), QUIET);
}

worker.addEventListener("message", ({ data }) => {
  if (data.model) return void chrome.runtime.sendMessage({ type: "model", model: data.model }).catch(() => {});
  waiting.get(data.number)?.(data);
  waiting.delete(data.number);
  rest();
});
worker.addEventListener("error", () => {
  for (const reply of waiting.values()) reply({ ok: false });
  window.close(); // the next look starts fresh
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.to !== "thumbnails" || sender.tab) return;
  const number = ++count;
  waiting.set(number, reply);
  clearTimeout(timer);
  worker.postMessage({ number, job: msg.job, id: msg.id });
  return true;
});
rest();
