import { services } from "../src/modules/services";
import { HuoshanMatx } from "../src/modules/services/huoshan-matx";
import { getString } from "../src/utils/locale";
import { clearPref, getPref, setPref } from "../src/utils/prefs";
import type { TranslateTask } from "../src/utils/task";
import type Addon from "../src/addon";

if (!(globalThis as { addon?: unknown }).addon) {
  (globalThis as unknown as { addon: unknown }).addon = (
    Zotero as unknown as { PDFTranslate: Addon }
  ).PDFTranslate;
}

const ENDPOINT =
  "https://openspeech.bytedance.com/api/v3/machine_translation/matx_translate";
const AUTO_SOURCE_PREF = "huoshan-matx.autoSource";
const SUCCESS = {
  code: 20000000,
  data: { translation_list: [{ translation: "机器学习。" }] },
};
const PRIVATE_MESSAGE = "private-response-with-test-key";

type Task = Required<TranslateTask>;
type RequestOptions = NonNullable<Parameters<typeof Zotero.HTTP.request>[2]>;

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: "huoshan-matx-test",
    type: "text",
    raw: "Machine learning.",
    result: "",
    audio: [],
    service: "huoshan-matx",
    candidateServices: [],
    itemId: undefined,
    langfrom: "en-US",
    langto: "zh-CN",
    langfromInferred: false,
    status: "processing",
    extraTasks: [],
    secret: "test-key",
    silent: false,
    callerID: "test",
    processed: false,
    ...overrides,
  };
}

async function expectError(data: Task, message: string) {
  let caught: unknown;
  try {
    await HuoshanMatx.translate(data);
  } catch (error) {
    caught = error;
  }
  assert.strictEqual(caught, message);
  assert.notInclude(String(caught), PRIVATE_MESSAGE);
  assert.notInclude(String(caught), "test-key");
  assert.strictEqual(data.result, "");
}

describe("Volcengine Machine Translation Large Model service", function () {
  let originalRequest: typeof Zotero.HTTP.request;
  let requests: Array<{ method: string; options: RequestOptions }>;
  let status: number;
  let response: unknown;
  let networkError: Error | undefined;
  let originalAutoSource: boolean;

  beforeEach(function () {
    requests = [];
    status = 200;
    response = SUCCESS;
    networkError = undefined;
    originalAutoSource = getPref(AUTO_SOURCE_PREF);
    clearPref(AUTO_SOURCE_PREF);
    originalRequest = Zotero.HTTP.request;
    Zotero.HTTP.request = (async (method, url, options) => {
      if (String(url) !== ENDPOINT) {
        return originalRequest.call(Zotero.HTTP, method, url, options);
      }
      requests.push({ method, options: options! });
      if (networkError) throw networkError;
      return { status, response } as XMLHttpRequest;
    }) as typeof Zotero.HTTP.request;
  });

  afterEach(function () {
    Zotero.HTTP.request = originalRequest;
    if (originalAutoSource) {
      setPref(AUTO_SOURCE_PREF, true);
    } else {
      clearPref(AUTO_SOURCE_PREF);
    }
  });

  it("registers separately from the existing Volcengine services", function () {
    assert.strictEqual(services.getServiceById("huoshan-matx"), HuoshanMatx);
    assert.isDefined(services.getServiceById("huoshan"));
    assert.isDefined(services.getServiceById("huoshanweb"));
    assert.isFalse(getPref(AUTO_SOURCE_PREF));
  });

  it("validates and normalizes the secret without revealing it in help text", function () {
    const validate = HuoshanMatx.secretValidator!;
    assert.deepInclude(validate("  test-key  "), {
      secret: "test-key",
      status: true,
    });
    assert.deepInclude(validate(" app-id # test-key "), {
      secret: "app-id#test-key",
      status: true,
    });
    assert.notInclude(validate("test-key").info, "test-key");
  });

  it("translates English to simplified Chinese with a new-console API key and fresh request IDs", async function () {
    const data = task();
    await HuoshanMatx.translate(data);
    await HuoshanMatx.translate(data);
    assert.lengthOf(requests, 2);
    const [{ method, options }] = requests;
    const requestIds = requests.map(({ options }) => {
      const headers = options.headers as Record<string, string>;
      const id = headers["X-Api-Request-Id"];
      assert.match(id, /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i);
      return id;
    });
    assert.notStrictEqual(requestIds[0], requestIds[1]);
    assert.strictEqual(method, "POST");
    assert.deepEqual(options.headers, {
      "Content-Type": "application/json",
      "X-Api-Resource-Id": "volc.speech.mt",
      "X-Api-Key": "test-key",
      "X-Api-Request-Id": requestIds[0],
    });
    assert.deepEqual(JSON.parse(String(options.body)), {
      source_language: "en",
      target_language: "zh",
      text_list: ["Machine learning."],
    });
    assert.deepInclude(options, {
      responseType: "json",
      successCodes: false,
      followRedirects: false,
      errorDelayMax: 0,
      logBodyLength: 0,
    });
    assert.strictEqual(data.result, "机器学习。");
  });

  it("translates traditional Chinese to English using fresh legacy request IDs", async function () {
    const data = task({
      secret: "app-id#test-key",
      raw: "機器學習。",
      langfrom: "zh-TW",
      langto: "en-GB",
    });
    response = {
      code: 20000000,
      data: { translation_list: [{ translation: "Machine learning." }] },
    };
    await HuoshanMatx.translate(data);
    await HuoshanMatx.translate(data);
    assert.lengthOf(requests, 2);
    const ids = requests.map(({ options }) => {
      const headers = options.headers as Record<string, string>;
      assert.notProperty(headers, "X-Api-Key");
      assert.deepInclude(headers, {
        "X-Api-App-Key": "app-id",
        "X-Api-Access-Key": "test-key",
        "X-Api-Resource-Id": "volc.speech.mt",
      });
      assert.deepEqual(JSON.parse(String(options.body)), {
        source_language: "zh-Hant",
        target_language: "en",
        text_list: ["機器學習。"],
      });
      const id = headers["X-Api-Request-Id"];
      assert.match(id, /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i);
      return id;
    });
    assert.notStrictEqual(ids[0], ids[1]);
    assert.strictEqual(data.result, "Machine learning.");
  });

  for (const [langfrom, langto, source, target] of [
    ["iw", "no", "he", "nb"],
    ["no", "iw", "nb", "he"],
  ]) {
    it(`normalizes ${langfrom} to ${source} and ${langto} to ${target}`, async function () {
      const data = task({ langfrom, langto });
      await HuoshanMatx.translate(data);
      assert.deepEqual(JSON.parse(String(requests[0].options.body)), {
        source_language: source,
        target_language: target,
        text_list: [data.raw],
      });
    });
  }

  it("omits the source language when provider detection is enabled", async function () {
    setPref(AUTO_SOURCE_PREF, true);
    const data = task({ langfrom: "eo", langto: "zh-Hant-HK" });
    await HuoshanMatx.translate(data);
    assert.deepEqual(JSON.parse(String(requests[0].options.body)), {
      target_language: "zh-Hant",
      text_list: [data.raw],
    });
  });

  it("rejects invalid input before sending a request", async function () {
    for (const secret of [
      "",
      "#test-key",
      "app#",
      "app#key#extra",
      "test key",
    ]) {
      assert.isFalse(HuoshanMatx.secretValidator!(secret).status);
      await expectError(
        task({ secret }),
        getString("service-huoshan-matx-error-key"),
      );
    }
    await expectError(
      task({ raw: " " }),
      getString("service-huoshan-matx-error-empty"),
    );
    const unsupported = getString("service-huoshan-matx-error-language", {
      args: { language: "eo" },
    });
    await expectError(task({ langfrom: "eo" }), unsupported);
    await expectError(task({ langto: "eo" }), unsupported);
    assert.isEmpty(requests);
  });

  it("localizes HTTP failures without exposing the server response", async function () {
    response = { message: PRIVATE_MESSAGE };
    for (const [httpStatus, reason] of [
      [401, "auth"],
      [403, "auth"],
      [429, "rate"],
      [413, "length"],
      [0, "network"],
      [500, "http"],
    ] as const) {
      status = httpStatus;
      await expectError(
        task(),
        getString(`service-huoshan-matx-error-${reason}`, {
          args: { status },
        }),
      );
    }
  });

  it("rejects business failures even with HTTP 200", async function () {
    response = { ...SUCCESS, code: 45000001, message: PRIVATE_MESSAGE };
    await expectError(
      task(),
      getString("service-huoshan-matx-error-api", {
        args: { code: "45000001" },
      }),
    );
    response = { code: 45000130, message: PRIVATE_MESSAGE };
    await expectError(task(), getString("service-huoshan-matx-error-length"));
  });

  it("rejects malformed responses and empty translations", async function () {
    for (const invalid of [
      null,
      { ...SUCCESS, code: PRIVATE_MESSAGE },
      { code: 20000000, data: { translation_list: [] } },
      { code: 20000000, data: { translation_list: [{ translation: " " }] } },
    ]) {
      response = invalid;
      await expectError(
        task(),
        getString("service-huoshan-matx-error-response"),
      );
    }
  });

  it("localizes network exceptions without exposing request details", async function () {
    networkError = new Error(PRIVATE_MESSAGE);
    await expectError(task(), getString("service-huoshan-matx-error-network"));
    assert.lengthOf(requests, 1);
  });
});
