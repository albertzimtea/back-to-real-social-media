// Keeps YouTube's autoplay switch off. Playlists still play through.
setInterval(() => {
  document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]')?.click();
}, 1000);
