import { getPref, setPref, clearPref } from "./prefs";
import { getString } from "./locale";
import type { TranslateTaskProcessor } from "./task";

export interface GlossaryEntry {
  source: string;
  fullName: string;
  target: string;
  mode: "expand" | "replace" | "keep" | "both";
  caseSensitive: boolean;
  wholeWord: boolean;
  enabled: boolean;
}
export const columns = ["source", "fullName", "target", "mode", "caseSensitive", "wholeWord", "enabled"] as const;
let cached = "";
let entries: GlossaryEntry[] = [];
let rules: { entry: GlossaryEntry; regex: RegExp }[] = [];
export function glossaryKey() {
  return `${!!getPref("glossary.enabled")}:${getPref("glossary.manifest") || ""}`;
}
export function validateEntries(value: unknown): GlossaryEntry[] {
  if (!Array.isArray(value)) throw new Error(getString("glossary-invalid"));
  const seen = new Set<string>();
  return value.map((row) => {
    if (!row || typeof row !== "object") throw new Error(getString("glossary-invalid"));
    const e = { fullName: "", target: "", mode: "replace", caseSensitive: true, wholeWord: true, enabled: true, ...row } as GlossaryEntry;
    if ([e.source, e.fullName, e.target].some((v) => typeof v !== "string") || !e.source.trim() || !["expand", "replace", "keep", "both"].includes(e.mode) || [e.enabled, e.wholeWord, e.caseSensitive].some((v) => typeof v !== "boolean") || (e.mode === "expand" && !e.fullName.trim()) || (["replace", "both"].includes(e.mode) && !e.target.trim()) || seen.has(e.source)) {
      throw new Error(getString("glossary-invalid"));
    }
    seen.add(e.source);
    return Object.fromEntries(columns.map((k) => [k, e[k]])) as unknown as GlossaryEntry;
  });
}
export function readGlossary() {
  const manifest = String(getPref("glossary.manifest") || "");
  if (manifest !== cached) {
    if (!manifest) { cached = ""; entries = []; rules = []; return []; }
    const { id, count } = JSON.parse(manifest);
    let text = "";
    for (let i = 0; i < count; i++) text += getPref(`glossary.data.${id}.${i}`) || "";
    entries = validateEntries(JSON.parse(text));
    rules = entries.filter((e) => e.enabled).sort((a, b) => b.source.length - a.source.length).map((entry) => ({ entry, regex: new RegExp(entry.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), entry.caseSensitive ? "uy" : "iuy") }));
    cached = manifest;
  }
  return entries.map((e) => ({ ...e }));
}
export function saveGlossary(value: GlossaryEntry[]) {
  const valid = validateEntries(value);
  const text = JSON.stringify(valid);
  const old = String(getPref("glossary.manifest") || "");
  const id = `${Date.now()}${Zotero.Utilities.randomString()}`;
  const count = Math.ceil(text.length / 4000);
  // Publish the manifest only after all chunks have been written.
  for (let i = 0; i < count; i++) setPref(`glossary.data.${id}.${i}`, text.slice(i * 4000, (i + 1) * 4000));
  setPref("glossary.manifest", JSON.stringify({ id, count }));
  if (old) {
    try {
      const previous = JSON.parse(old);
      for (let i = 0; i < previous.count; i++) clearPref(`glossary.data.${previous.id}.${i}`);
    } catch {
      // A cleanup failure must not report a successfully published save as failed.
    }
  }
}

// Formatting syntax and opaque content never participate in matching.
const opaque = /<!--[\s\S]*?-->|<(script|style|code|pre)\b[^>]*>[\s\S]*?<\/\1\s*>|<[^>]*>|```[\s\S]*?```|`[^`]*`|\$\$[\s\S]*?\$\$|\$[^$\n]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\]\([^)]*\)|https?:\/\/[^\s<>]+|&(?:#\d+|#x[\da-f]+|\w+);/gi;
const word = /[\p{L}\p{N}_]/u;
export function glossaryProcessor(processor: TranslateTaskProcessor): TranslateTaskProcessor {
  return async (data) => {
    if (!getPref("glossary.enabled")) return processor(data);
    readGlossary();
    if (!rules.length) return processor(data);
    const snapshot = rules.slice();
    const parts: { text: string; fixed: boolean }[] = [];
    let pending = "";
    let matched = false;
    const flush = () => { if (pending) parts.push({ text: pending, fixed: false }); pending = ""; };
    const scan = (text: string) => {
      for (let i = 0; i < text.length;) {
        const found = snapshot.find(({ entry, regex }) => {
          regex.lastIndex = i;
          const m = regex.exec(text);
          return !!m && (!entry.wholeWord || (!word.test(text[i - 1] || "") && !word.test(text[i + m[0].length] || "")));
        });
        if (!found) { pending += text[i++]; continue; }
        found.regex.lastIndex = i;
        const original = found.regex.exec(text)![0];
        const e = found.entry;
        matched = true;
        if (e.mode === "expand") pending += e.fullName;
        else {
          flush();
          parts.push({ text: e.mode === "keep" ? original : e.mode === "both" ? `${e.target}（${original}）` : e.target, fixed: true });
        }
        i += original.length;
      }
    };
    let end = 0;
    for (const m of data.raw.matchAll(new RegExp(opaque))) {
      scan(data.raw.slice(end, m.index));
      flush();
      parts.push({ text: m[0], fixed: true });
      end = m.index! + m[0].length;
    }
    scan(data.raw.slice(end));
    flush();
    if (!matched) return processor(data);
    // Each segment uses a detached task. Engines may stream into it, but cannot
    // overwrite the source task or expose incomplete internal state in the UI.
    let result = "";
    const append = (text: string) => {
      // Normalize spaces only at joins between Chinese text, preserving newlines.
      if (/\p{Script=Han}[ \t]*$/u.test(result) && /^[ \t]*\p{Script=Han}/u.test(text)) {
        result = result.replace(/[ \t]+$/u, "");
        text = text.replace(/^[ \t]+/u, "");
      }
      result += text;
    };
    for (const part of parts) {
      if (part.fixed || !part.text.trim()) { append(part.text); continue; }
      const leading = part.text.match(/^\s*/u)![0];
      const trailing = part.text.match(/\s*$/u)![0];
      const segment = { ...data, raw: part.text.trim(), result: "", audio: [], extraTasks: [], type: "custom" as const };
      await processor(segment);
      if (!segment.result.trim()) throw new Error(getString("glossary-empty"));
      append(leading + segment.result + trailing);
    }
    data.result = result;
    data.audio = [];
  };
}

export function parseGlossary(text: string, json: boolean) {
  text = text.replace(/^\uFEFF/, "");
  if (json) return validateEntries(JSON.parse(text));
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else cell += c;
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell); cell = ""; closed = false;
      if (c !== ",") { rows.push(row); row = []; if (c === "\r" && text[i + 1] === "\n") i++; }
    } else { if (closed || c === '"') throw new Error(getString("glossary-invalid")); cell += c; }
  }
  if (quoted) throw new Error(getString("glossary-invalid"));
  if (cell || row.length) { row.push(cell); rows.push(row); }
  if (rows.shift()?.join(",") !== columns.join(",")) throw new Error(getString("glossary-invalid"));
  return validateEntries(rows.map((r) => {
    if (r.length !== columns.length) throw new Error(getString("glossary-invalid"));
    return Object.fromEntries(columns.map((k, i) => {
      if (i < 4) return [k, r[i]];
      if (!["true", "false"].includes(r[i])) throw new Error(getString("glossary-invalid"));
      return [k, r[i] === "true"];
    }));
  }));
}
export function exportGlossary(value: GlossaryEntry[], json: boolean) {
  if (json) return JSON.stringify(value, null, 2);
  return columns.join(",") + "\r\n" + value.map((e) => columns.map((k) => '"' + String(e[k]).replace(/"/g, '""') + '"').join(",")).join("\r\n");
}
