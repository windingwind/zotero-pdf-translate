// This script runs in the preferences window scope, so document is that window's
/* eslint-disable no-restricted-globals */
// Loaded by Zotero into the preferences pane's scope before the pane markup is
// inserted. Zotero dispatches a non-bubbling "load" event on the pane's root
// element once it is in the document, so catch it in the capture phase. Listen on
// the document: "load" events never propagate from a document to its window.
// Replaces the inline onload handler, which the chrome baseline CSP blocks in
// Zotero 11 (Firefox 153).
import { config } from "../../package.json";

const paneID = `zotero-prefpane-${config.addonRef}`;

document.addEventListener(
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
