// This script runs inside standalone.xhtml, so window/document are that window
/* eslint-disable no-restricted-globals */
// Handlers for standalone.xhtml. Inline event handlers are blocked by the
// chrome baseline CSP in Zotero 11 (Firefox 153).
window.addEventListener(
  "load",
  () => {
    (window as any).arguments[0].loadLock.resolve();
  },
  { once: true },
);

document.getElementById("cmd_close")?.addEventListener("command", () => {
  window.close();
});
