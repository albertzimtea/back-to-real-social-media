// The YouTube channels you blocked: [{ name, handle }], newest first.
export const list = async () => (await chrome.storage.local.get({ blocked: [] })).blocked;

const same = (a, b) => (a.handle && b.handle ? a.handle === b.handle : a.name === b.name);

export async function change(channel, block) {
  const rest = (await list()).filter((c) => !same(c, channel));
  const { name = "", handle = "" } = channel;
  await chrome.storage.local.set({ blocked: block ? [{ name, handle }, ...rest] : rest });
}
