import { services } from "../src/modules/services";
import type { TranslateService } from "../src/modules/services/base";
import {
  startTranslateTaskRun,
  updateTranslateTaskRaw,
} from "../src/utils/task";
import type { TranslateTask } from "../src/utils/task";

function makeTask(raw = "first paragraph"): TranslateTask {
  return {
    id: "translation-run-test",
    type: "text",
    raw,
    result: "previous result",
    audio: [{ text: "previous audio", url: "old" }],
    service: "test",
    candidateServices: [],
    itemId: -1,
    langfrom: "en-US",
    langto: "zh-CN",
    status: "waiting",
    extraTasks: [],
  };
}

describe("Translation task runs", function () {
  it("isolates concurrent runs and ignores a late completion", async function () {
    const addon = Zotero.PDFTranslate;
    const globals = globalThis as {
      addon?: typeof addon;
      ztoolkit?: typeof addon.data.ztoolkit;
    };
    const previousAddon = globals.addon;
    const previousToolkit = globals.ztoolkit;
    globals.addon = addon;
    globals.ztoolkit = addon.data.ztoolkit;

    const originalGetService = services.getServiceById;
    const requests: { task: Required<TranslateTask>; finish: () => void }[] =
      [];
    const service: TranslateService = {
      id: "test",
      type: "sentence",
      translate: (task) =>
        new Promise<void>((resolve) =>
          requests.push({ task, finish: resolve }),
        ),
    };
    services.getServiceById = (id) =>
      id === "test" ? service : originalGetService.call(services, id);

    try {
      const task = makeTask();
      const first = services.runTranslationTask(task, {
        noDisplay: true,
        noCache: true,
      });
      assert.equal(task.result, "");
      assert.deepEqual(task.audio, []);

      const second = services.runTranslationTask(task, {
        noDisplay: true,
        noCache: true,
      });
      requests[0].task.result = "old streaming result";
      assert.equal(task.result, "");
      requests[1].task.result = "new result";
      requests[1].finish();
      assert.isTrue(await second);

      requests[0].task.result = "old result";
      requests[0].finish();
      assert.isFalse(await first);
      assert.equal(task.result, "new result");
      assert.equal(task.status, "success");

      const fallbackTask = makeTask();
      fallbackTask.candidateServices = ["fallback"];
      services.getServiceById = (id) => ({
        id,
        type: "sentence",
        translate: (data) => {
          data.result = id === "fallback" ? "fallback result" : "";
        },
      });
      assert.isTrue(
        await services.runTranslationTask(fallbackTask, {
          noDisplay: true,
          noCache: true,
        }),
      );
      assert.equal(fallbackTask.service, "fallback");
      assert.equal(fallbackTask.result, "fallback result");
    } finally {
      services.getServiceById = originalGetService;
      globals.addon = previousAddon;
      globals.ztoolkit = previousToolkit;
    }
  });

  it("clears results and invalidates running requests when source text changes", function () {
    const task = makeTask();
    const extra = { ...makeTask(), extraTasks: [] as [] };
    task.extraTasks.push(extra);
    const mainRun = startTranslateTaskRun(task);
    const extraRun = startTranslateTaskRun(extra);

    updateTranslateTaskRaw(task, "second paragraph");
    mainRun.task.result = "late main result";
    extraRun.task.result = "late extra result";

    for (const current of [task, extra]) {
      assert.equal(current.raw, "second paragraph");
      assert.equal(current.result, "");
      assert.deepEqual(current.audio, []);
      assert.equal(current.status, "waiting");
    }
    assert.isFalse(mainRun.isCurrent());
    assert.isFalse(extraRun.isCurrent());
  });

  it("does not revive an old request if the original text is restored", function () {
    const task = makeTask();
    const run = startTranslateTaskRun(task);
    updateTranslateTaskRaw(task, "second paragraph");
    updateTranslateTaskRaw(task, "first paragraph");
    run.task.result = "late result";
    assert.isFalse(run.isCurrent());
    assert.equal(task.result, "");
  });

  it("uses the shared task generation when a different bundle invalidates it", function () {
    const task = makeTask();
    const run = startTranslateTaskRun(task);
    const sharedTask: TranslateTask & { runVersion?: number } = task;
    sharedTask.runVersion = (sharedTask.runVersion ?? 0) + 1;
    run.task.result = "late result";
    assert.isFalse(run.isCurrent());
    assert.equal(task.result, "previous result");
  });
});
