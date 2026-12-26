// Every switch in the popup, and what is on from the start.
export const FEATURES = {
  YouTube: {
    hosts: ["youtube.com"],
    switches: {
      noShorts: "No Shorts or games",
      hideAi: "No AI videos",
      hideAiThumbs: "No AI thumbnails",
      skipSponsors: "Skip sponsor segments",
      noAutoplay: "No autoplay",
      fourPerRow: "4 videos per row",
      blockChannels: "Block channel button",
    },
  },
  Instagram: {
    hosts: ["instagram.com"],
    switches: {
      noReels: "No endless Reels",
      followInstagram: "Only people you follow",
    },
  },
  X: {
    hosts: ["x.com", "twitter.com"],
    switches: { followX: "Only people you follow" },
  },
};

const OFF = ["hideAiThumbs"]; // needs a large download, so you choose
const keys = Object.values(FEATURES).flatMap((site) => Object.keys(site.switches));
export const DEFAULTS = { enabled: true, paused: [], ...Object.fromEntries(keys.map((key) => [key, !OFF.includes(key)])) };
