/*
 * Regression test for the secondary translation pass: the fast primary result
 * is replaced by the secondary service result without another Translate click.
 * Uses the mock LLM server from `npm test`, which echoes the request summary
 * (including the model name) as the translation.
 */
import { services } from "../src/modules/services";
import type { TranslateTask } from "../src/utils/task";
import { addTranslateTask, getActiveTextTask } from "../src/utils/task";
import { getPref, setPref } from "../src/utils/prefs";
import { getServiceSecret, setServiceSecret } from "../src/utils/secret";
import { waitUtilAsync } from "../src/utils/wait";
import { getString } from "../src/utils/locale";
import {
  SECOND_PASS_OFF,
  menuValueToServiceId,
  serviceIdToMenuValue,
} from "../src/utils/secondPass";
import type Addon from "../src/addon";

const MOCK = "http://127.0.0.1:23190/v1/chat/completions";
const PRIMARY = "customgpt2";
const SECONDARY = "customgpt3";
const RERUN = "customgpt1";

/*
 * The test sandbox does not get the plugin's bare `addon`/`ztoolkit`
 * globals; bridge the running instance so the translation pipeline can use
 * its logger and refresh hooks.
 */
if (!(globalThis as { addon?: unknown }).addon) {
  const running = (Zotero as unknown as { PDFTranslate?: Addon }).PDFTranslate;
  (globalThis as { addon?: unknown }).addon = running;
}
if (!(globalThis as { ztoolkit?: unknown }).ztoolkit) {
  const running = (Zotero as unknown as { PDFTranslate?: Addon }).PDFTranslate;
  (globalThis as { ztoolkit?: unknown }).ztoolkit = running?.data.ztoolkit ?? {
    log: () => {},
  };
}

function configure(prefix: string, model: string) {
  setPref(`${prefix}.endPoint`, MOCK);
  setPref(`${prefix}.model`, model);
  setPref(`${prefix}.prompt`, "${sourceText}");
  setPref(`${prefix}.apiFormat`, "openai");
  setPref(`${prefix}.temperature`, "0.3");
  setPref(`${prefix}.stream`, false);
}

async function waitForSecondPass(task: TranslateTask) {
  const deadline = Date.now() + 15000;
  while (task.secondPass?.status === "processing" && Date.now() < deadline) {
    await Zotero.Promise.delay(100);
  }
}

describe("Secondary service menu values", function () {
  it("maps the blank option to the disabled preference", function () {
    assert.equal(menuValueToServiceId(SECOND_PASS_OFF), "");
    assert.equal(serviceIdToMenuValue(""), SECOND_PASS_OFF);
    assert.equal(menuValueToServiceId("cnki"), "cnki");
    assert.equal(serviceIdToMenuValue("cnki"), "cnki");
  });

  it("restores all four selections in a newly opened Zotero panel", function () {
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedSessionPrimary = running.data.translate.sessionTranslateSource;
    const savedSessionSecond = running.data.translate.sessionSecondPassService;
    const prefKeys = [
      "translateSource",
      "secondPassService",
      "sourceLanguage",
      "targetLanguage",
    ] as const;
    const saved = prefKeys.map((key) => getPref(key));
    const doc = Zotero.getMainWindow().document;
    const createPanel = () => doc.createXULElement("translator-plugin-panel");
    let panel = createPanel();
    const savedName = getPref("renameServices.customgpt2");
    try {
      running.data.translate.sessionTranslateSource = undefined;
      running.data.translate.sessionSecondPassService = undefined;
      setPref("translateSource", "cnki");
      setPref("secondPassService", RERUN);
      setPref("sourceLanguage", "en-US");
      setPref("targetLanguage", "zh-CN");
      setPref("renameServices.customgpt2", 'A & "B" <C> > D');

      doc.documentElement.appendChild(panel);
      const selections: [string, string][] = [
        ["services", PRIMARY],
        ["second-pass-service", SECONDARY],
        ["langfrom", "fr-FR"],
        ["langto", "de-DE"],
      ];
      for (const [id, value] of selections) {
        const item = panel.querySelector(
          `#zoteropdftranslate-${id} menuitem[value="${value}"]`,
        ) as XUL.MenuItem;
        item.doCommand();
      }
      // Sidebar service changes are session-only; languages persist independently.
      assert.equal(getPref("translateSource"), "cnki");
      assert.equal(getPref("secondPassService"), RERUN);
      assert.equal(getPref("sourceLanguage"), "fr-FR");
      assert.equal(getPref("targetLanguage"), "de-DE");

      // Another panel in the same session reflects the session service overrides.
      panel.remove();
      panel = createPanel();
      doc.documentElement.appendChild(panel);
      (panel as unknown as { render(): void }).render();
      for (const [id, value] of selections) {
        const menu = panel.querySelector(
          `#zoteropdftranslate-${id}`,
        ) as XUL.MenuList;
        assert.equal(menu.selectedItem?.getAttribute("value"), value);
        assert.equal(menu.label, menu.selectedItem?.getAttribute("label"));
      }

      // Disabling the secondary pass via the blank entry is also session-only.
      const offItem = panel.querySelector(
        `#zoteropdftranslate-second-pass-service menuitem[value="${SECOND_PASS_OFF}"]`,
      ) as XUL.MenuItem;
      offItem.doCommand();
      assert.equal(services.getSecondPassService(), "");
      assert.equal(getPref("secondPassService"), RERUN);

      panel.remove();
      panel = createPanel();
      doc.documentElement.appendChild(panel);
      (panel as unknown as { render(): void }).render();
      const offMenu = panel.querySelector(
        "#zoteropdftranslate-second-pass-service",
      ) as XUL.MenuList;
      assert.equal(
        offMenu.selectedItem?.getAttribute("value"),
        SECOND_PASS_OFF,
      );
      assert.equal(offMenu.value, SECOND_PASS_OFF);

      // Simulating a restart clears session overrides: services revert to
      // Preferences defaults while languages remain persisted.
      running.data.translate.sessionTranslateSource = undefined;
      running.data.translate.sessionSecondPassService = undefined;
      panel.remove();
      panel = createPanel();
      doc.documentElement.appendChild(panel);
      (panel as unknown as { render(): void }).render();
      for (const [id, expected] of [
        ["services", "cnki"],
        ["second-pass-service", RERUN],
        ["langfrom", "fr-FR"],
        ["langto", "de-DE"],
      ]) {
        const menu = panel.querySelector(
          `#zoteropdftranslate-${id}`,
        ) as XUL.MenuList;
        assert.equal(menu.selectedItem?.getAttribute("value"), expected);
        assert.equal(menu.label, menu.selectedItem?.getAttribute("label"));
      }
    } finally {
      panel.remove();
      setPref("renameServices.customgpt2", savedName);
      running.data.translate.sessionTranslateSource = savedSessionPrimary;
      running.data.translate.sessionSecondPassService = savedSessionSecond;
      prefKeys.forEach((key, index) => setPref(key, saved[index]));
    }
  });

  it("opens dialogs and persists menu selections in Zotero preferences", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedSessionPrimary = running.data.translate.sessionTranslateSource;
    const savedSessionSecond = running.data.translate.sessionSecondPassService;
    const prefKeys = [
      "translateSource",
      "secondPassService",
      "sourceLanguage",
      "targetLanguage",
    ] as const;
    const saved = prefKeys.map((key) => getPref(key));
    const pane = Zotero.PreferencePanes.pluginPanes.find(
      (entry) => entry.pluginID === "zoteropdftranslate@euclpts.com",
    )!;
    running.data.translate.sessionTranslateSource = SECONDARY;
    running.data.translate.sessionSecondPassService = PRIMARY;
    setPref("translateSource", PRIMARY);
    setPref("secondPassService", SECONDARY);
    setPref("sourceLanguage", "fr-FR");
    setPref("targetLanguage", "de-DE");

    let prefs = Zotero.Utilities.Internal.openPreferences(pane.id!)!;
    let dialog: Window | undefined;
    try {
      await waitUtilAsync(
        () => !!prefs.document.querySelector("#zoteropdftranslate-langto"),
      );
      const initialMenus: [string, string][] = [
        ["sentenceServices", PRIMARY],
        ["secondPassService", SECONDARY],
        ["langfrom", "fr-FR"],
        ["langto", "de-DE"],
      ];
      for (const [id, expected] of initialMenus) {
        const menu = prefs.document.querySelector(
          `#zoteropdftranslate-${id}`,
        ) as XUL.MenuList;
        assert.equal(menu.value, expected);
        assert.equal(menu.selectedItem?.getAttribute("value"), expected);
      }

      for (const [id, title] of [
        ["renameServices", getString("service-renameServices-title")],
        [
          "sentenceServicesStatus",
          getString("service-dialog-title", {
            args: { service: getString(`service-${PRIMARY}`) },
          }),
        ],
      ]) {
        const button = prefs.document.querySelector(
          `#zoteropdftranslate-${id}`,
        ) as XUL.Button;
        assert.isFalse(button.hidden);
        button.click();
        await waitUtilAsync(
          () => {
            const recent = Services.wm.getMostRecentWindow(
              null,
            ) as Window | null;
            if (recent?.document.title !== title) return false;
            dialog = recent;
            return true;
          },
          25,
          3000,
        ).catch(() => assert.fail(`Dialog did not open: ${id}`));
        dialog!.close();
        dialog = undefined;
      }

      const updates: [string, string, string, string][] = [
        ["sentenceServices", "translateSource", RERUN, RERUN],
        ["secondPassService", "secondPassService", SECOND_PASS_OFF, ""],
        ["langfrom", "sourceLanguage", "es-ES", "es-ES"],
        ["langto", "targetLanguage", "ja-JP", "ja-JP"],
      ];
      for (const [id, prefKey, menuValue, prefValue] of updates) {
        const item = prefs.document.querySelector(
          `#zoteropdftranslate-${id} menuitem[value="${menuValue}"]`,
        ) as XUL.MenuItem;
        item.doCommand();
        assert.equal(getPref(prefKey), prefValue);
      }
      // Updating defaults in Preferences clears sidebar session overrides.
      assert.isUndefined(running.data.translate.sessionTranslateSource);
      assert.isUndefined(running.data.translate.sessionSecondPassService);
      assert.equal(services.getPrimaryService(), RERUN);
      assert.equal(services.getSecondPassService(), "");
      prefs.close();

      prefs = Zotero.Utilities.Internal.openPreferences(pane.id!)!;
      await waitUtilAsync(
        () => !!prefs.document.querySelector("#zoteropdftranslate-langto"),
      );
      for (const [id, , menuValue] of updates) {
        const menu = prefs.document.querySelector(
          `#zoteropdftranslate-${id}`,
        ) as XUL.MenuList;
        assert.equal(menu.value, menuValue);
        assert.equal(menu.selectedItem?.getAttribute("value"), menuValue);
      }
    } finally {
      dialog?.close();
      prefs.close();
      running.data.translate.sessionTranslateSource = savedSessionPrimary;
      running.data.translate.sessionSecondPassService = savedSessionSecond;
      prefKeys.forEach((key, index) => setPref(key, saved[index]));
    }
  });
});

describe("Secondary translation pass", function () {
  const prefKeys = [
    "translateSource",
    "secondPassService",
    "sourceLanguage",
    "targetLanguage",
  ];
  let savedPrefs: (string | number | boolean)[];
  let savedSecrets: string[];
  let savedSessionPrimary: string | undefined;
  let savedSessionSecond: string | undefined;

  before(function () {
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    savedSessionPrimary = running.data.translate.sessionTranslateSource;
    savedSessionSecond = running.data.translate.sessionSecondPassService;
    running.data.translate.sessionTranslateSource = undefined;
    running.data.translate.sessionSecondPassService = undefined;
    savedPrefs = prefKeys.map((key) => getPref(key));
    savedSecrets = [PRIMARY, SECONDARY, RERUN].map((id) =>
      getServiceSecret(id),
    );

    configure("customGPT2", "primary-model");
    configure("customGPT3", "secondary-model");
    configure("customGPT1", "rerun-model");
    for (const id of [PRIMARY, SECONDARY, RERUN]) {
      setServiceSecret(id, "test-key");
    }
    setPref("translateSource", PRIMARY);
    setPref("secondPassService", SECONDARY);
    setPref("sourceLanguage", "en-US");
    setPref("targetLanguage", "zh-CN");
  });

  after(function () {
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    services.cancelActiveSecondPass();
    running.data.translate.sessionTranslateSource = savedSessionPrimary;
    running.data.translate.sessionSecondPassService = savedSessionSecond;
    prefKeys.forEach((key, index) => setPref(key, savedPrefs[index]));
    [PRIMARY, SECONDARY, RERUN].forEach((id, index) =>
      setServiceSecret(id, savedSecrets[index]),
    );
  });

  it("replaces the primary result with the secondary result", async function () {
    this.timeout(20000);
    const task: TranslateTask = {
      id: `secondary-pass-${Date.now()}`,
      type: "text",
      raw: "The quick brown fox jumps over the lazy dog.",
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };

    await services.runTranslationTask(task, { noCache: true });
    await waitForSecondPass(task);

    assert.equal(task.secondPass?.service, SECONDARY);
    assert.equal(task.secondPass?.status, "success");
    assert.include(task.result, "model=secondary-model");
    assert.notInclude(task.result, "model=primary-model");
  });

  it("re-runs the secondary pass after switching the service", async function () {
    this.timeout(20000);
    setPref("secondPassService", SECONDARY);
    const addon = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedActiveTaskId = addon.data.popup.activeTaskId;
    const savedPopup = addon.data.popup.currentPopup;
    const task: TranslateTask = {
      id: `secondary-switch-${Date.now()}`,
      type: "text",
      raw: "Switching the secondary service should replace the result again.",
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    addon.data.translate.queue.push(task);
    addon.data.popup.activeTaskId = task.id;

    await services.runTranslationTask(task, { noCache: true });
    await waitForSecondPass(task);
    assert.include(task.result, "model=secondary-model");

    // A newer task in the queue must not cause the popup refresh to read an
    // older entry: rerunning must move the active task to the head.
    const newer: TranslateTask = {
      ...task,
      id: `secondary-newer-${Date.now()}`,
      raw: "A newer selection.",
      result: "",
      status: "waiting",
      extraTasks: [],
    };
    addon.data.translate.queue.push(newer);
    // The visible popup task wins over a newer queued task.
    addon.data.popup.currentPopup = {
      isConnected: true,
    } as HTMLDivElement;
    assert.equal(getActiveTextTask()?.id, task.id);
    addon.data.popup.currentPopup = savedPopup;
    setPref("secondPassService", RERUN);
    services.rerunSecondPass(task);
    assert.equal(addon.data.translate.queue.at(-1)?.id, task.id);
    await waitForSecondPass(task);

    assert.equal(task.secondPass?.service, RERUN);
    assert.equal(task.secondPass?.status, "success");
    assert.include(task.result, "model=rerun-model");
    assert.notInclude(task.result, "model=secondary-model");
    assert.equal(getActiveTextTask()?.id, task.id);

    addon.data.translate.queue = addon.data.translate.queue.filter(
      (item) => item !== task && item !== newer,
    );
    addon.data.popup.activeTaskId = savedActiveTaskId;
    addon.data.popup.currentPopup = savedPopup;
  });

  it("handles concat mode by returning the updated task and cancelling any pending second pass", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedConcat = running.data.translate.concatCheckbox;
    const savedActiveTaskId = running.data.popup.activeTaskId;
    let cancelled = false;
    const existing: TranslateTask = {
      id: `concat-base-${Date.now()}`,
      type: "text",
      raw: "First sentence.",
      result: "old result",
      primaryResult: "old primary",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "success",
      extraTasks: [],
      secondPass: {
        service: SECONDARY,
        requestID: "concat-pending",
        raw: "First sentence.",
        status: "processing",
        cancel: () => {
          cancelled = true;
        },
      },
    };
    running.data.translate.queue.push(existing);
    try {
      setPref("secondPassService", SECONDARY);
      running.data.translate.concatCheckbox = true;
      const concatTask = addTranslateTask(
        "Second sentence.",
        undefined,
        "text",
      );
      assert.strictEqual(concatTask, existing);
      assert.isTrue(cancelled);
      assert.isUndefined(concatTask?.secondPass);
      assert.isUndefined(concatTask?.primaryResult);
      assert.equal(concatTask?.status, "waiting");
      assert.equal(concatTask?.raw, "First sentence. Second sentence.");

      await running.hooks.onTranslate(undefined);
      await running.hooks.onTranslate(concatTask);
      await waitForSecondPass(existing);

      assert.equal(existing.secondPass?.status, "success");
      assert.include(existing.result, "Second sentence.");
      assert.include(existing.result, "model=secondary-model");
    } finally {
      existing.secondPass?.cancel?.();
      running.data.translate.concatCheckbox = savedConcat;
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== existing,
      );
    }
  });

  it("does not start a second pass on waiting tasks when switching secondary service", function () {
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const waitingTask: TranslateTask = {
      id: `waiting-task-${Date.now()}`,
      type: "text",
      raw: "Untranslated selection waiting for user click.",
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    running.data.translate.queue.push(waitingTask);
    try {
      setPref("secondPassService", SECONDARY);
      services.rerunSecondPass(waitingTask);
      assert.isUndefined(waitingTask.secondPass);
    } finally {
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== waitingTask,
      );
    }
  });

  it("does not refresh the UI when a background task finishes after switching selection", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedStream = getPref("customGPT3.stream");
    const savedActiveTaskId = running.data.popup.activeTaskId;
    const savedPopup = running.data.popup.currentPopup;
    const origPopupRefresh = running.hooks.onReaderPopupRefresh;
    const origPanelRefresh = running.hooks.onReaderTabPanelRefresh;

    const bgTask: TranslateTask = {
      id: `bg-task-${Date.now()}`,
      type: "text",
      raw: "Background selection that finishes after switching.",
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    const activeTask: TranslateTask = {
      id: `fg-task-${Date.now()}`,
      type: "text",
      raw: "Current active selection.",
      result: "active result",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "success",
      extraTasks: [],
    };
    running.data.translate.queue.push(bgTask);
    try {
      setPref("secondPassService", SECONDARY);
      setPref("customGPT3.stream", true);
      await services.runTranslationTask(bgTask, { noCache: true });

      // User moves on to a different selection while secondary pass is in-flight.
      running.data.translate.queue.push(activeTask);
      running.data.popup.activeTaskId = activeTask.id;
      running.data.popup.currentPopup = {
        isConnected: true,
      } as HTMLDivElement;

      let refreshCalls = 0;
      running.hooks.onReaderPopupRefresh = () => {
        refreshCalls++;
      };
      running.hooks.onReaderTabPanelRefresh = () => {
        refreshCalls++;
      };

      await waitForSecondPass(bgTask);
      assert.equal(bgTask.secondPass?.status, "success");
      assert.include(bgTask.result, "model=secondary-model");
      assert.equal(refreshCalls, 0);
    } finally {
      bgTask.secondPass?.cancel?.();
      setPref("customGPT3.stream", savedStream);
      running.hooks.onReaderPopupRefresh = origPopupRefresh;
      running.hooks.onReaderTabPanelRefresh = origPanelRefresh;
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.popup.currentPopup = savedPopup;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== bgTask && item !== activeTask,
      );
    }
  });

  it("reuses cached secondary results when unchanged and reruns only the new secondary service when switched", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedActiveTaskId = running.data.popup.activeTaskId;
    const raw = `Cache hit secondary pass sample ${Date.now()}.`;
    const makeTask = (suffix: string): TranslateTask => ({
      id: `cache-${suffix}-${Date.now()}`,
      type: "text",
      raw,
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    });
    const task1 = makeTask("1");
    const task2 = makeTask("2");
    const task3 = makeTask("3");
    try {
      setPref("secondPassService", SECONDARY);
      running.data.translate.queue.push(task1);
      await services.runTranslationTask(task1, { noCache: true });
      await waitForSecondPass(task1);
      assert.equal(task1.secondPass?.status, "success");
      assert.include(task1.result, "model=secondary-model");
      assert.include(task1.primaryResult ?? "", "model=primary-model");

      // Same secondPassService: reuse cached secondary result without re-querying.
      running.data.translate.queue.push(task2);
      await services.runTranslationTask(task2);
      assert.equal(task2.secondPass?.requestID, "cache");
      assert.equal(task2.secondPass?.service, SECONDARY);
      assert.include(task2.result, "model=secondary-model");
      assert.include(task2.primaryResult ?? "", "model=primary-model");

      // Different secondPassService: reuse cached primary result and run new secondary service.
      setPref("secondPassService", RERUN);
      running.data.translate.queue.push(task3);
      await services.runTranslationTask(task3);
      assert.include(task3.result, "model=primary-model");
      await waitForSecondPass(task3);
      assert.equal(task3.secondPass?.service, RERUN);
      assert.equal(task3.secondPass?.status, "success");
      assert.include(task3.result, "model=rerun-model");
      assert.include(task3.primaryResult ?? "", "model=primary-model");
    } finally {
      [task1, task2, task3].forEach((t) => t.secondPass?.cancel?.());
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== task1 && item !== task2 && item !== task3,
      );
    }
  });

  it("defers LLM secondary pass until LLM primary finishes so concurrent requests do not collide", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedActiveTaskId = running.data.popup.activeTaskId;
    const origHttpRequest = Zotero.HTTP.request;
    const events: string[] = [];
    const task: TranslateTask = {
      id: `defer-llm-${Date.now()}`,
      type: "text",
      raw: `Sequential LLM order sample ${Date.now()}.`,
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    Zotero.HTTP.request = (async (method, url, options = {}) => {
      let model = "";
      if (url === MOCK && typeof options.body === "string") {
        model = String(JSON.parse(options.body).model || "");
        events.push(`start:${model}`);
      }
      try {
        return await Reflect.apply(origHttpRequest, Zotero.HTTP, [
          method,
          url,
          options,
        ]);
      } finally {
        if (model) events.push(`end:${model}`);
      }
    }) as typeof Zotero.HTTP.request;
    try {
      setPref("secondPassService", SECONDARY);
      running.data.translate.queue.push(task);
      await services.runTranslationTask(task, { noCache: true });
      await waitForSecondPass(task);

      assert.deepEqual(events, [
        "start:primary-model",
        "end:primary-model",
        "start:secondary-model",
        "end:secondary-model",
      ]);
      assert.include(task.result, "model=secondary-model");
    } finally {
      task.secondPass?.cancel?.();
      Zotero.HTTP.request = origHttpRequest;
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== task,
      );
    }
  });

  it("aborts the underlying HTTP request when switching selections or cancelling secondary pass", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedActiveTaskId = running.data.popup.activeTaskId;
    const origHttpRequest = Zotero.HTTP.request;
    let abortedCount = 0;
    let secondaryCalls = 0;

    Zotero.HTTP.request = ((method, url, options = {}) => {
      if (url === MOCK && typeof options.body === "string") {
        const parsed = JSON.parse(options.body);
        if (parsed.model === "secondary-model") {
          secondaryCalls++;
          return new Promise((_resolve, reject) => {
            options.cancellerReceiver?.(() => {
              abortedCount++;
              reject(new Error("aborted"));
            });
          });
        }
      }
      return Reflect.apply(origHttpRequest, Zotero.HTTP, [
        method,
        url,
        options,
      ]);
    }) as typeof Zotero.HTTP.request;

    const task: TranslateTask = {
      id: `abort-test-${Date.now()}`,
      type: "text",
      raw: `Abort stale secondary request ${Date.now()}.`,
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    try {
      setPref("secondPassService", SECONDARY);
      running.data.translate.queue.push(task);
      await services.runTranslationTask(task, { noCache: true });
      await waitUtilAsync(() => secondaryCalls === 1, 20, 2000);

      // Rerun forces a fresh request and immediately aborts the stuck one.
      setPref("secondPassService", SECONDARY);
      services.rerunSecondPass(task);
      await waitUtilAsync(() => secondaryCalls === 2, 20, 2000);
      assert.equal(abortedCount, 1);

      // Disabling via session override aborts the new in-flight request too.
      services.setSecondPassService("", { persist: false });
      assert.equal(abortedCount, 2);
      assert.isUndefined(task.secondPass);
    } finally {
      services.cancelActiveSecondPass();
      running.data.translate.sessionSecondPassService = undefined;
      Zotero.HTTP.request = origHttpRequest;
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== task,
      );
    }
  });

  it("handles streaming onload fallback and silent non-stream errors without leaking Translating status", async function () {
    this.timeout(20000);
    const running = (Zotero as unknown as { PDFTranslate: Addon }).PDFTranslate;
    const savedActiveTaskId = running.data.popup.activeTaskId;
    const savedStream = getPref("customGPT3.stream");
    const origHttpRequest = Zotero.HTTP.request;
    let mode: "bad-json" | "non-sse-stream" = "bad-json";

    Zotero.HTTP.request = ((method, url, options = {}) => {
      if (url === MOCK && typeof options.body === "string") {
        const parsed = JSON.parse(options.body);
        if (parsed.model === "secondary-model") {
          const fakeXhr = {
            status: 200,
            response: "",
            responseText: "",
            timeout: 30000,
            onload: null as null | (() => void),
            onprogress: null as null | ((e: any) => void),
          };
          options.requestObserver?.(fakeXhr);
          if (mode === "bad-json") {
            fakeXhr.responseText = "<html>502 Bad Gateway</html>";
            fakeXhr.onload?.();
            return Promise.resolve(fakeXhr as unknown as XMLHttpRequest);
          }
          const payload = JSON.stringify({
            choices: [{ message: { content: "fallback-json-result" } }],
          });
          fakeXhr.response = payload;
          fakeXhr.responseText = payload;
          fakeXhr.onload?.();
          return Promise.resolve(fakeXhr as unknown as XMLHttpRequest);
        }
      }
      return Reflect.apply(origHttpRequest, Zotero.HTTP, [
        method,
        url,
        options,
      ]);
    }) as typeof Zotero.HTTP.request;

    const task1: TranslateTask = {
      id: `silent-fail-${Date.now()}`,
      type: "text",
      raw: `Silent non-stream error test ${Date.now()}.`,
      result: "",
      audio: [],
      service: PRIMARY,
      candidateServices: [],
      itemId: undefined,
      status: "waiting",
      extraTasks: [],
    };
    const task2: TranslateTask = {
      ...task1,
      id: `stream-fallback-${Date.now()}`,
      raw: `Stream onload JSON fallback test ${Date.now()}.`,
      result: "",
    };
    try {
      setPref("secondPassService", SECONDARY);
      setPref("customGPT3.stream", false);
      running.data.translate.queue.push(task1);
      await services.runTranslationTask(task1, { noCache: true });
      await waitForSecondPass(task1);
      assert.equal(task1.secondPass?.status, "fail");
      assert.include(task1.result, "model=primary-model");
      assert.notInclude(task1.result, getString("status-translating"));

      mode = "non-sse-stream";
      setPref("customGPT3.stream", true);
      running.data.translate.queue.push(task2);
      await services.runTranslationTask(task2, { noCache: true });
      await waitForSecondPass(task2);
      assert.equal(task2.secondPass?.status, "success");
      assert.equal(task2.result, "fallback-json-result");
    } finally {
      [task1, task2].forEach((t) => t.secondPass?.cancel?.());
      services.cancelActiveSecondPass();
      setPref("customGPT3.stream", savedStream);
      Zotero.HTTP.request = origHttpRequest;
      running.data.popup.activeTaskId = savedActiveTaskId;
      running.data.translate.queue = running.data.translate.queue.filter(
        (item) => item !== task1 && item !== task2,
      );
    }
  });
});
