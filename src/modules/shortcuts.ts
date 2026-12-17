const concatKey = Zotero.isMac ? "Meta" : "Control";

export function registerShortcuts() {
  ztoolkit.Keyboard.register((ev, data) => {
    if (data.type === "keydown") {
      if (ev.key === concatKey) {
        addon.data.translate.concatKey = true;
      }
    }
    if (data.type === "keyup") {
      addon.data.translate.concatKey = false;
      if (data.keyboard?.equals("accel,T")) {
        // Zotero 11 can have multiple main windows (reader windows are main
        // windows too), so act on the window the key was pressed in.
        // The event may come from a reader iframe, so resolve the top window.
        const eventWin = (ev.target as Element | null)?.ownerDocument
          ?.defaultView;
        const win = ((eventWin?.browsingContext as any)?.topChromeWindow ??
          Zotero.getMainWindow()) as _ZoteroTypes.MainWindow | null;
        if (!win?.Zotero_Tabs) {
          return;
        }
        addon.hooks.onShortcuts(
          // `selectedIsLibrary` (Zotero 11) also covers extra library tabs
          (win.Zotero_Tabs as any).selectedIsLibrary
            ? "library"
            : win.Zotero_Tabs.selectedType,
          win,
        );
      }
    }
  });
}
