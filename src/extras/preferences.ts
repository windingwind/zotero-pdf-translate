// This script runs in the preferences window scope, so window is that window
/* eslint-disable no-restricted-globals */
// Loaded by Zotero into the preferences pane's scope before the pane markup is
// inserted. Zotero dispatches a non-bubbling "load" event on the pane's root
// element once it is in the document, so catch it in the capture phase.
// Replaces the inline onload handler, which the chrome baseline CSP blocks in
// Zotero 11 (Firefox 153).
import { config } from "../../package.json";

const paneID = `zotero-prefpane-${config.addonRef}`;

// Some versions insert the fragment before loading its scripts, or dispatch
// its load event outside the window capture path. Observe insertion as well.
const initialize = () => {
  const pane = document.getElementById(paneID);
  if (!pane) return;
  // @ts-expect-error - Plugin instance is not typed
  Zotero[config.addonInstance]?.hooks.onPrefsLoad({ target: pane });
};
const observer = new MutationObserver(() => {
  if (document.getElementById(paneID)) {
    initialize();
    observer.disconnect();
  }
});
observer.observe(document.documentElement, { childList: true, subtree: true });
initialize();
window.addEventListener("unload", () => observer.disconnect(), { once: true });

window.addEventListener(
  "load",
  (event) => {
    if ((event.target as Element | null)?.id !== paneID) {
      return;
    }
    // @ts-expect-error - Plugin instance is not typed
    Zotero[config.addonInstance]?.hooks.onPrefsLoad(event);
  },
  true,
);
