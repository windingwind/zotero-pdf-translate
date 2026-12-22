// Standalone tests: no Zotero process, network, or additional dependencies.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

test("preferences registration requests XUL parsing for the XUL fragment", () => {
  const exported = {};
  let registered;
  const source = fs.readFileSync(path.join(__dirname, "../src/modules/preferenceWindow.ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    exports: exported,
    rootURI: "jar:file:///plugin.xpi!/",
    Zotero: { PreferencePanes: { register: (options) => { registered = options; } } },
    require(id) {
      if (id === "../../package.json") return require("../package.json");
      if (id === "../utils/locale") return { getString: (key) => key };
      return {};
    },
  });
  exported.registerPrefsWindow();
  assert.equal(registered.defaultXUL, true);
  assert.equal(registered.scripts.length, 1);
  assert.ok(registered.src.endsWith("chrome/content/preferences.xhtml"));
});

function setup() {
  const prefs = new Map();
  let serial = 0;
  const exported = {};
  const source = fs.readFileSync(path.join(__dirname, "../src/utils/glossary.ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    exports: exported,
    require(id) {
      if (id === "./prefs") return {
        getPref: (k) => prefs.get(k),
        setPref: (k, v) => prefs.set(k, v),
        clearPref: (k) => prefs.delete(k),
      };
      if (id === "./locale") return { getString: (k) => k };
      throw new Error(`Unexpected dependency: ${id}`);
    },
    Zotero: { Utilities: { randomString: () => String(++serial) } },
  });
  prefs.set("glossary.enabled", true);
  return { api: exported, prefs };
}
const entry = (source, target, options = {}) => ({
  source, target, fullName: "", mode: "replace",
  caseSensitive: true, wholeWord: true, enabled: true, ...options,
});
async function translate(api, raw, processor = (data) => { data.result = data.raw; }) {
  const task = { raw, result: "", audio: [], extraTasks: [], type: "text" };
  await api.glossaryProcessor(processor)(task);
  assert.equal(task.raw, raw);
  return task.result;
}

test("word boundaries, repeated matches, and case sensitivity", async () => {
  const { api } = setup();
  api.saveGlossary([entry("STAR", "同时收发"), entry("SI", "自干扰")]);
  assert.equal(await translate(api, "STAR STAR START star SI SIC SINR SIGNAL"),
    "同时收发同时收发 START star 自干扰 SIC SINR SIGNAL");
});
test("longest phrase wins and replacements are not recursive", async () => {
  const { api } = setup();
  api.saveGlossary([entry("Self-Interference", "short"), entry("Self-Interference Cancellation", "STAR"), entry("STAR", "other")]);
  assert.equal(await translate(api, "Self-Interference Cancellation"), "STAR");
});
test("four modes and escaped regex characters", async () => {
  const { api } = setup();
  api.saveGlossary([
    entry("A", "", { mode: "expand", fullName: "Alpha" }),
    entry("B", "乙"), entry("C", "", { mode: "keep", caseSensitive: false }),
    entry("D", "丁", { mode: "both" }), entry("C++", "language"),
  ]);
  assert.equal(await translate(api, "A B c D C++"), "Alpha 乙 c 丁（D） language");
});
test("HTML attributes, code, formula and URL remain opaque", async () => {
  const { api } = setup(); api.saveGlossary([entry("STAR", "术语")]);
  const raw = '<b title="STAR">STAR</b> `STAR` $STAR$ https://x/STAR';
  assert.equal(await translate(api, raw), '<b title="STAR">术语</b> `STAR` $STAR$ https://x/STAR');
});
test("CSV and JSON round trips preserve Unicode, commas, quotes, and newlines", () => {
  const { api } = setup();
  const records = [entry("STAR", '中文,引号"\n第二行')];
  for (const json of [true, false]) {
    const result = api.parseGlossary("\uFEFF" + api.exportGlossary(records, json), json);
    assert.deepEqual(JSON.parse(JSON.stringify(result)), records);
  }
});
test("invalid imports do not modify persistent data", () => {
  const { api } = setup(); api.saveGlossary([entry("A", "甲")]);
  const revision = api.glossaryKey();
  for (const text of ['[{"source":"A","mode":"bad"}]', '[{"source":"A","target":"甲"},{"source":"A","target":"乙"}]', '{}']) {
    assert.throws(() => api.parseGlossary(text, true));
    assert.equal(api.glossaryKey(), revision);
  }
  assert.throws(() => api.parseGlossary('source,fullName,target,mode,caseSensitive,wholeWord,enabled\nA,,x,replace,yes,true,true', false));
});
test("chunk storage, cache revision, disabling and clearing", async () => {
  const { api, prefs } = setup();
  api.saveGlossary([entry("A", "甲".repeat(5000))]);
  assert.equal(api.readGlossary()[0].target.length, 5000);
  const before = api.glossaryKey();
  api.saveGlossary([entry("A", "乙")]);
  assert.notEqual(api.glossaryKey(), before);
  assert.equal(await translate(api, "A"), "乙");
  prefs.set("glossary.enabled", false);
  assert.equal(await translate(api, "A"), "A");
  prefs.set("glossary.enabled", true); api.saveGlossary([]);
  assert.equal(await translate(api, "A"), "A");
});
test("concurrent requests retain their glossary snapshot", async () => {
  const { api } = setup(); api.saveGlossary([entry("A", "甲")]);
  let release;
  const wait = new Promise((resolve) => { release = resolve; });
  const first = translate(api, "x A", async (data) => { await wait; data.result = "translated"; });
  api.saveGlossary([entry("A", "乙")]);
  assert.equal(await translate(api, "A"), "乙");
  release(); assert.equal(await first, "translated 甲");
});
test("engine failures do not publish a partial result", async () => {
  const { api } = setup(); api.saveGlossary([entry("A", "甲")]);
  const task = { raw: "A text", result: "", audio: [], extraTasks: [] };
  await assert.rejects(api.glossaryProcessor(() => { throw new Error("offline"); })(task), /offline/);
  assert.equal(task.result, "");
});
test("Chinese joins drop English spaces while English and newlines survive", async () => {
  const { api } = setup(); api.saveGlossary([entry("STAR", "同时收发")]);
  assert.equal(await translate(api, "before STAR after", (data) => {
    data.result = data.raw === "before" ? "设计" : "系统";
  }), "设计同时收发系统");
  assert.equal(await translate(api, "before\nSTAR\nafter", (data) => {
    data.result = "中文";
  }), "中文\n同时收发\n中文");
  api.saveGlossary([entry("STAR", "STAR", { mode: "keep" })]);
  assert.equal(await translate(api, "before STAR after"), "before STAR after");
});
