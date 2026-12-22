import { columns, readGlossary, saveGlossary, parseGlossary, exportGlossary, GlossaryEntry } from "../../utils/glossary";
import { getString } from "../../utils/locale";

export function glossaryDialog(source = "") {
  const t = (key: string) => getString(`glossary-${key}`);
  const dialog = new ztoolkit.Dialog(1, 1);
  const state: Record<string, any> = {};
  const parent = Zotero.getMainWindow();
  const report = (error: unknown) => Zotero.alert(parent, t("title"), String(error));
  let list: GlossaryEntry[];
  try { list = readGlossary(); } catch (e) { report(e); return; }
  const existing = list.find((e) => e.source === source);
  let editing = existing?.source || "";
  const fields = new Map<string, HTMLInputElement | HTMLSelectElement>();
  const modeRadios = new Map<string, HTMLInputElement>();
  let tableBody: HTMLTableSectionElement;
  let toggleAll: HTMLInputElement;
  let search: HTMLInputElement;
  const highlight = () => {
    for (const row of Array.from(tableBody.rows)) {
      row.classList.toggle("selected", row.getAttribute("data-source") === editing);
      row.setAttribute("aria-selected", String(row.getAttribute("data-source") === editing));
    }
  };
  const render = () => {
    const doc = tableBody.ownerDocument;
    const create = (tag: string) => doc.createElementNS("http://www.w3.org/1999/xhtml", tag);
    tableBody.replaceChildren();
    toggleAll.checked = list.length > 0 && list.every((e) => e.enabled);
    toggleAll.indeterminate = list.some((e) => e.enabled) && !toggleAll.checked;
    toggleAll.disabled = !list.length;
    for (const e of list.filter((e) => `${e.source} ${e.fullName} ${e.target}`.toLowerCase().includes(search.value.toLowerCase()))) {
      const row = create("tr") as HTMLTableRowElement;
      row.dataset.source = e.source;
      row.tabIndex = 0;
      for (const value of [e.source, e.fullName, e.target]) {
        const cell = create("td"); cell.textContent = value; cell.setAttribute("title", value); row.append(cell);
      }
      const cell = create("td");
      const checkbox = create("input") as HTMLInputElement;
      checkbox.type = "checkbox"; checkbox.checked = e.enabled;
      checkbox.setAttribute("aria-label", `${t("enabled")} ${e.source}`);
      checkbox.addEventListener("click", (event) => event.stopPropagation());
      checkbox.addEventListener("change", () => {
        try {
          persist(list.map((item) => item.source === e.source ? { ...item, enabled: checkbox.checked } : item));
          if (editing === e.source) (fields.get("enabled") as HTMLInputElement).checked = checkbox.checked;
        } catch (error) { checkbox.checked = e.enabled; report(error); }
      });
      cell.append(checkbox); row.append(cell);
      const choose = () => fill(e);
      row.addEventListener("click", choose);
      row.addEventListener("keydown", (event) => {
        if (event.target === row && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); choose(); }
      });
      tableBody.append(row);
    }
    highlight();
  };
  const fill = (e?: GlossaryEntry) => {
    editing = e?.source || "";
    for (const k of columns) {
      const field = fields.get(k)!;
      if (field.getAttribute("type") === "checkbox") (field as HTMLInputElement).checked = e ? e[k] as boolean : true;
      else field.value = String(e?.[k] ?? (k === "mode" ? "replace" : k === "source" ? source : ""));
    }
    for (const [mode, radio] of modeRadios) radio.checked = mode === fields.get("mode")!.value;
    highlight();
  };
  const persist = (next: GlossaryEntry[]) => { saveGlossary(next); list = next; render(); };
  const action = async (name: string) => {
    try {
      if (name === "add") { source = ""; fill(); }
      if (name === "save") {
        const entry = Object.fromEntries(columns.map((k) => [k, fields.get(k)!.getAttribute("type") === "checkbox" ? (fields.get(k) as HTMLInputElement).checked : fields.get(k)!.value])) as unknown as GlossaryEntry;
        const collision = list.find((e) => e.source === entry.source && e.source !== editing);
        if (collision && !parent.confirm(t("overwrite"))) return;
        persist([...list.filter((e) => e.source !== editing && e.source !== entry.source), entry]);
        editing = entry.source;
        highlight();
      }
      if (name === "delete" && editing && parent.confirm(t("confirm"))) { persist(list.filter((e) => e.source !== editing)); source = ""; fill(); }
      if (name === "clear" && parent.confirm(t("confirm"))) { persist([]); source = ""; fill(); }
      if (name === "import" || name === "export") {
        const path = await new ztoolkit.FilePicker(t(name), name === "import" ? "open" : "save", [["JSON", "*.json"], ["CSV", "*.csv"]], "glossary.json").open();
        if (!path) return;
        if (!/\.(json|csv)$/i.test(path)) throw new Error(t("invalid"));
        const json = /\.json$/i.test(path);
        if (name === "export") await Zotero.File.putContentsAsync(path, exportGlossary(list, json));
        else {
          const incoming = parseGlossary(String(await Zotero.File.getContentsAsync(path, "UTF-8")), json);
          const replace = parent.confirm(t("import-replace"));
          if (replace) { if (!parent.confirm(t("confirm"))) return; persist(incoming); }
          else {
            const duplicates = incoming.some((e) => list.some((old) => old.source === e.source));
            const overwrite = duplicates && parent.confirm(t("duplicates"));
            const next = new Map(list.map((e) => [e.source, e]));
            for (const e of incoming) if (overwrite || !next.has(e.source)) next.set(e.source, e);
            persist([...next.values()]);
          }
        }
      }
    } catch (e) { report(e); }
  };
  state.loadCallback = () => {
  const doc = dialog.window.document;
  const root = doc.getElementById("glossary-root")!;
  const element = (tag: string) => doc.createElementNS("http://www.w3.org/1999/xhtml", tag) as HTMLElement;
  const style = element("style");
  style.textContent = `
    /* Bound HTML content to the viewport: percentage widths inside Toolkit's
       XUL boxes otherwise inherit their intrinsic width and overflow. */
    #glossary-root { font: menu; width: calc(100vw - 44px); min-width: 0; max-width: calc(100vw - 44px); color: var(--color-text-primary, CanvasText); }
    #glossary-root * { box-sizing: border-box; }
    #glossary-root input[type=text], #glossary-root input[type=search] {
      min-width: 0; width: 100%; padding: 5px 9px; border: 1px solid var(--color-border, #bbb); border-radius: 5px;
    }
    #glossary-root .table-scroll { height: 190px; min-width: 0; width: 100%; overflow-x: hidden; overflow-y: auto; margin: 12px 0 16px;
      border: 1px solid var(--color-border, #bbb); border-radius: 6px; background: Field; color: FieldText; }
    #glossary-root table { border-collapse: separate; border-spacing: 0; table-layout: fixed; width: 100%; min-width: 0; max-width: 100%; font-size: 12px; }
    #glossary-root th { position: sticky; top: 0; background: var(--color-background-secondary, #eee); z-index: 1; text-align: left; }
    #glossary-root th, #glossary-root td { padding: 8px 10px; border-bottom: 1px solid var(--color-border, #ddd); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #glossary-root th:last-child, #glossary-root td:last-child { text-align: center; }
    #glossary-root tbody tr { cursor: pointer; }
    #glossary-root tbody tr:hover { background: var(--color-background-secondary, #f2f2f2); }
    #glossary-root tbody tr.selected { background: SelectedItem; color: SelectedItemText; }
    #glossary-root .editor { display: grid; grid-template-columns: 90px minmax(0, 1fr); gap: 8px 14px; align-items: center; }
    #glossary-root .field-label { text-align: right; }
    #glossary-root .modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; padding: 6px 0; }
    #glossary-root .choice { display: inline-flex; align-items: center; gap: 5px; }
    #glossary-root .flags { display: flex; flex-wrap: wrap; gap: 20px; grid-column: 2; }
    #glossary-root .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--color-border, #ccc); }
    #glossary-root button { padding: 6px 13px; border: 1px solid var(--color-border, #bbb); border-radius: 5px; cursor: pointer; }
    #glossary-root button.primary { background: #2865cf; color: white; border-color: #2865cf; }
  `;
  root.append(style);
  search = element("input") as HTMLInputElement; search.type = "search";
  search.placeholder = t("search"); search.setAttribute("aria-label", t("search"));
  search.addEventListener("input", render); root.append(search);
  const scroll = element("div"); scroll.className = "table-scroll";
  const table = element("table");
  const colgroup = element("colgroup");
  for (const width of ["15%", "50%", "20%", "15%"]) {
    const col = element("col"); col.style.width = width; colgroup.append(col);
  }
  table.append(colgroup);
  const head = element("thead"); const header = element("tr");
  for (const key of ["term", "full", "chinese", "enabled"]) {
    const th = element("th"); th.setAttribute("scope", "col");
    if (key === "enabled") {
      const label = element("label"); label.className = "choice";
      toggleAll = element("input") as HTMLInputElement; toggleAll.type = "checkbox";
      toggleAll.title = t("toggle-all"); toggleAll.setAttribute("aria-label", t("toggle-all"));
      toggleAll.addEventListener("change", () => {
        const enabled = toggleAll.checked;
        try {
          persist(list.map((e) => ({ ...e, enabled })));
          (fields.get("enabled") as HTMLInputElement).checked = enabled;
        } catch (error) { report(error); render(); }
      });
      label.append(doc.createTextNode(t(key)), toggleAll); th.append(label);
    } else th.textContent = t(key);
    header.append(th);
  }
  head.append(header); table.append(head);
  tableBody = element("tbody") as HTMLTableSectionElement; table.append(tableBody);
  scroll.append(table); root.append(scroll);
  const editor = element("div"); editor.className = "editor"; root.append(editor);
  const flags = element("div"); flags.className = "flags";
  for (const k of columns) {
    const input = element("input") as HTMLInputElement;
    input.id = `glossary-field-${k}`;
    fields.set(k, input);
    if (["caseSensitive", "wholeWord", "enabled"].includes(k)) {
      input.type = "checkbox";
      // Keep enabled in the form state for saving, with its only visible
      // controls in the table (per-row and header).
      if (k === "enabled") {
        input.hidden = true;
        editor.append(input);
        continue;
      }
      const label = element("label"); label.className = "choice";
      label.append(input, doc.createTextNode(t(k))); flags.append(label);
      continue;
    }
    const label = element("label"); label.className = "field-label";
    label.textContent = t(k); label.setAttribute("for", input.id); editor.append(label);
    if (k === "mode") {
      input.type = "hidden";
      label.removeAttribute("for");
      const choices = element("div"); choices.className = "modes";
      choices.setAttribute("role", "radiogroup"); choices.setAttribute("aria-label", t(k));
      for (const mode of ["expand", "replace", "keep", "both"]) {
        const choice = element("label"); choice.className = "choice";
        const radio = element("input") as HTMLInputElement;
        radio.type = "radio"; radio.name = "glossary-mode"; radio.value = mode;
        radio.addEventListener("change", () => {
          if (!radio.checked) return;
          const previous = input.value;
          input.value = mode;
          const saved = list.find((e) => e.source === editing);
          if (!saved) return; // New entries are committed with Save term.
          try {
            // Save the mode and its required translation fields immediately.
            // Leave unrelated, unsaved source/flag edits in the editor alone.
            persist(list.map((e) => e.source === editing ? {
              ...e,
              mode: mode as GlossaryEntry["mode"],
              fullName: fields.get("fullName")!.value,
              target: fields.get("target")!.value,
            } : e));
          } catch (error) {
            input.value = previous;
            for (const [value, control] of modeRadios) control.checked = value === previous;
            report(error);
          }
        });
        choice.append(radio, doc.createTextNode(t(mode))); choices.append(choice);
        modeRadios.set(mode, radio);
      }
      choices.append(input); editor.append(choices);
    } else {
      input.type = "text"; editor.append(input);
    }
  }
  editor.append(flags);
  const actions = element("div"); actions.className = "actions"; root.append(actions);
  for (const name of ["add", "save", "delete", "clear", "import", "export"]) {
    const button = element("button") as HTMLButtonElement;
    button.type = "button"; button.textContent = t(name);
    if (name === "save") button.className = "primary";
    if (name === "import") button.style.marginInlineStart = "auto";
    button.addEventListener("click", () => { void action(name); }); actions.append(button);
  }
  render(); fill(existing);
  };
  dialog.setDialogData(state).addCell(0, 0, {
    tag: "div", namespace: "html", styles: { padding: "14px", width: "100%", boxSizing: "border-box" },
    children: [{ tag: "div", namespace: "html", id: "glossary-root" }],
  }, false).open(t("title"), {
    width: Math.min(1000, parent.screen.availWidth - 60),
    height: Math.min(530, parent.screen.availHeight - 60),
    fitContent: false,
    resizable: true,
    centerscreen: true,
  });
}
