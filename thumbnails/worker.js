// Looks at a thumbnail and says whether it was made with AI. Everything happens on this computer.
import * as ort from "../vendor/onnxruntime/ort.wasm.min.mjs";

// The model: SwinV2 by Sloan Haywood, Apache 2.0. Pinned to one version and checked after the download.
const MODEL = "https://huggingface.co/SoldadoXara/ai-image-detector-deploy-ONNX/resolve/0df8696b5db0ab5bd72baeab571fec55d65128e7/onnx/model_uint8.onnx";
const BYTES = 198_899_721;
const SHA256 = "d82dad26ccecdd63d425188ccbbd5be4767b719ab801d549b9683e0123290937";

const SURE = 0.99; // lower catches more, but starts hiding real photos and films
const SIZE = 256;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

ort.env.wasm.wasmPaths = new URL("../vendor/onnxruntime/", import.meta.url).href;
// Half the processor at most, so the rest of the computer stays quick.
ort.env.wasm.numThreads = crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency >> 1)) : 1;

const tell = (model) => postMessage({ model });

async function download() {
  tell({ state: "loading", percent: 0 });
  const response = await fetch(MODEL, { credentials: "omit" });
  if (!response.ok) throw new Error(`Hugging Face answered ${response.status}`);
  const bytes = new Uint8Array(BYTES);
  let have = 0;
  let percent = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value: part } = await reader.read();
    if (done) break;
    bytes.set(part, have); // throws if the file is larger than it should be
    have += part.length;
    const now = Math.floor((have / BYTES) * 100);
    if (now > percent) tell({ state: "loading", percent: (percent = now) });
  }
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if ([...hash].map((b) => b.toString(16).padStart(2, "0")).join("") !== SHA256) throw new Error("The model file is not the expected one");
  return bytes;
}

async function file() {
  const cache = await caches.open("model");
  const saved = await cache.match(MODEL);
  if (saved) {
    tell({ state: "ready" });
    return new Uint8Array(await saved.arrayBuffer());
  }
  const bytes = await download();
  await cache.put(MODEL, new Response(bytes));
  tell({ state: "ready" });
  return bytes;
}

let session;
async function load() {
  try {
    return await ort.InferenceSession.create(await file(), {
      executionProviders: ["wasm"],
      // Without this it unpacks itself while loading and takes three times the memory, for the same speed and answers.
      extra: { optimization: { disable_specified_optimizers: "ConstantFolding" } },
    });
  } catch (error) {
    session = undefined; // try again next time
    tell({ state: "failed", at: Date.now() });
    throw error;
  }
}

async function picture(id) {
  for (const name of ["hq720", "mqdefault"]) {
    const response = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { credentials: "omit" });
    if (response.ok) return createImageBitmap(await response.blob());
  }
  throw new Error("No thumbnail");
}

const canvas = new OffscreenCanvas(SIZE, SIZE);
const pen = canvas.getContext("2d", { willReadFrequently: true });
pen.imageSmoothingQuality = "high";

async function chance(model, image, left, width) {
  pen.drawImage(image, left, 0, width, image.height, 0, 0, SIZE, SIZE);
  const { data } = pen.getImageData(0, 0, SIZE, SIZE);
  const area = SIZE * SIZE;
  const input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    for (let c = 0; c < 3; c++) input[c * area + i] = (data[i * 4 + c] / 255 - MEAN[c]) / SPREAD[c];
  }
  const { logits } = await model.run({ pixel_values: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const [made, real] = logits.data;
  return 1 / (1 + Math.exp(real - made));
}

// Two looks: the whole thumbnail, then only the middle. Both have to be sure.
async function look(id) {
  const model = await (session ??= load());
  const image = await picture(id);
  try {
    if ((await chance(model, image, 0, image.width)) <= SURE) return false;
    return (await chance(model, image, (image.width - image.height) / 2, image.height)) > SURE;
  } finally {
    image.close();
  }
}

const jobs = { prepare: () => (session ??= load()).then(() => true), look: ({ id }) => look(id) };

// One at a time.
let line = Promise.resolve();
addEventListener("message", ({ data }) => {
  line = line.then(async () => {
    try {
      postMessage({ number: data.number, ok: true, ai: await jobs[data.job](data) });
    } catch (error) {
      console.error(error);
      postMessage({ number: data.number, ok: false });
    }
  });
});
