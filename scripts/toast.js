// A short message with an undo button.
globalThis.noAdsToast = (text, undo, parent = document.body) => {
  document.querySelector(".no-ads-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "no-ads-toast";
  toast.setAttribute("role", "status");
  const button = document.createElement("button");
  button.textContent = "Undo";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    toast.remove();
    undo();
  });
  toast.append(text, button);
  parent.append(toast);
  setTimeout(() => toast.remove(), 5000);
};
