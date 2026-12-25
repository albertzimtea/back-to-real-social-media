// Safety net. If a video ad still starts, mute it, jump to its end and press skip.
(() => {
  const SKIP = ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button";
  let saved = null; // your sound and speed from before the ad

  function check(player) {
    const video = player.querySelector("video");
    if (!video) return;

    if (player.matches(".ad-showing, .ad-interrupting")) {
      saved ??= { video, muted: video.muted, rate: video.playbackRate };
      video.muted = true;
      if (Number.isFinite(video.duration) && video.currentTime < video.duration - 0.2) {
        video.currentTime = video.duration - 0.1;
      }
      player.querySelector(SKIP)?.click();
    } else if (saved) {
      saved.video.muted = saved.muted;
      saved.video.playbackRate = saved.rate;
      saved = null;
    }
  }

  // YouTube sometimes covers the video with a notice about ad blockers.
  function closeNotice() {
    const notice = document.querySelector("ytd-enforcement-message-view-model");
    if (!notice) return;
    (notice.closest("tp-yt-paper-dialog, ytd-popup-container > *") ?? notice).remove();
    document.querySelector("tp-yt-iron-overlay-backdrop")?.remove();
  }

  const watched = new WeakSet();
  function tick() {
    for (const player of document.querySelectorAll(".html5-video-player")) {
      if (!watched.has(player)) {
        watched.add(player);
        new MutationObserver(() => check(player)).observe(player, { attributes: true, attributeFilter: ["class"] });
      }
      check(player);
    }
    closeNotice();
  }

  setInterval(tick, 500);
  document.addEventListener("DOMContentLoaded", tick);
})();
