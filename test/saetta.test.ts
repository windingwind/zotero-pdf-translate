import { Saetta } from "../src/modules/services/saetta";
import { services } from "../src/modules/services";
import { getString } from "../src/utils/locale";
import type { TranslateTask } from "../src/utils/task";
import type Addon from "../src/addon";

if (!(globalThis as { addon?: unknown }).addon) {
  (globalThis as unknown as { addon: unknown }).addon = (
    Zotero as unknown as { PDFTranslate: Addon }
  ).PDFTranslate;
}

const ENDPOINT = "https://saettaai.com/api/v1/chat/completions";

type RequestOptions = NonNullable<Parameters<typeof Zotero.HTTP.request>[2]>;
type RecordedRequest = { method: string; url: string; options: RequestOptions };

function task(raw = "Machine learning."): Required<TranslateTask> {
  return {
    id: "saetta-test",
    type: "title",
    raw,
    result: "",
    audio: [],
    service: "saetta",
    candidateServices: [],
    itemId: undefined,
    langfrom: "en-US",
    langto: "de-DE",
    langfromInferred: false,
    status: "processing",
    extraTasks: [],
    secret: "test-key",
    silent: false,
    callerID: "test",
    processed: false,
  };
}

const delta = (content: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

async function getError(data: Required<TranslateTask>) {
  try {
    await Saetta.translate(data);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("Saetta AI service", function () {
  let originalRequest: typeof Zotero.HTTP.request;
  let requests: RecordedRequest[];
  let status: number;
  // The response text at each progress event; the last one is the full response
  let responses: string[];
  let resultsWhileStreaming: string[];
  let data: Required<TranslateTask>;

  beforeEach(function () {
    requests = [];
    status = 200;
    responses = [delta("Maschinelles Lernen.") + "data: [DONE]\n\n"];
    resultsWhileStreaming = [];
    data = task();
    originalRequest = Zotero.HTTP.request;
    Zotero.HTTP.request = (async (method, url, options) => {
      if (String(url) !== ENDPOINT) {
        return originalRequest.call(Zotero.HTTP, method, url, options);
      }
      requests.push({ method, url: String(url), options: options! });
      const request = { status, responseText: "" } as unknown as {
        responseText: string;
        onprogress: () => void;
      };
      options!.requestObserver!(request as unknown as XMLHttpRequest);
      for (const text of responses) {
        request.responseText = text;
        request.onprogress();
        resultsWhileStreaming.push(data.result);
      }
      return request as unknown as XMLHttpRequest;
    }) as typeof Zotero.HTTP.request;
  });

  afterEach(function () {
    Zotero.HTTP.request = originalRequest;
  });

  it("registers Saetta AI alongside existing services", function () {
    assert.strictEqual(services.getServiceById("saetta"), Saetta);
    assert.isDefined(services.getServiceById("google"));
    assert.include(getString("service-saetta"), "Saetta AI");
  });

  it("validates a key without displaying it", function () {
    const good = Saetta.secretValidator!("  test-key  ");
    assert.isTrue(good.status);
    assert.strictEqual(good.secret, "test-key");
    assert.notInclude(good.info, "test-key");
    assert.isFalse(Saetta.secretValidator!("").status);
    assert.isFalse(Saetta.secretValidator!("key\nextra").status);
  });

  it("sends the passage and both languages with Bearer auth", async function () {
    await Saetta.translate(data);
    assert.lengthOf(requests, 1);
    assert.strictEqual(requests[0].method, "POST");
    const headers = requests[0].options.headers as Record<string, string>;
    assert.strictEqual(headers.Authorization, "Bearer test-key");
    const body = JSON.parse(requests[0].options.body as string);
    assert.strictEqual(body.model, "saetta-ai");
    assert.isTrue(body.stream);
    const message = body.messages.at(-1).content;
    assert.include(message, "Machine learning.");
    assert.include(message, "from en-US to de-DE");
    assert.strictEqual(data.result, "Maschinelles Lernen.");
  });

  it("shows the translation while it arrives, also when a chunk is cut", async function () {
    const full =
      ": keepalive\n\n" +
      delta("Maschinelles ") +
      delta("Lernen.") +
      "data: [DONE]\n\n";
    const cut = full.indexOf("Lernen") + 3;
    responses = [full.slice(0, cut), full];
    await Saetta.translate(data);
    assert.deepEqual(resultsWhileStreaming, [
      "Maschinelles ",
      "Maschinelles Lernen.",
    ]);
    assert.strictEqual(data.result, "Maschinelles Lernen.");
  });

  it("round-trips through Zotero HTTP using the local mock server", async function () {
    Zotero.HTTP.request = ((method, url, options) =>
      originalRequest.call(
        Zotero.HTTP,
        method,
        String(url) === ENDPOINT
          ? "http://127.0.0.1:23190/v1/chat/completions"
          : url,
        options,
      )) as typeof Zotero.HTTP.request;
    await Saetta.translate(data);
    assert.include(data.result, "path=/v1/chat/completions");
    assert.include(data.result, "auth=true");
    assert.include(data.result, "model=saetta-ai");
    assert.include(data.result, "Machine learning.");
  });

  it("rejects a missing key before making a request", async function () {
    data.secret = " ";
    assert.strictEqual(
      await getError(data),
      getString("service-saetta-error-key"),
    );
    assert.lengthOf(requests, 0);
  });

  it("passes on the explanation of the API", async function () {
    status = 401;
    responses = [JSON.stringify({ error: { message: "This key is gone." } })];
    assert.strictEqual(await getError(data), "Saetta AI: This key is gone.");
    assert.strictEqual(data.result, "");
  });

  it("reports the status when a response has no explanation", async function () {
    status = 502;
    responses = ["<html>Bad gateway</html>"];
    assert.strictEqual(await getError(data), "Request error: 502");
    assert.strictEqual(data.result, "");
  });

  it("reports an error that arrives after the translation has started", async function () {
    responses = [
      delta("Maschinelles ") +
        `data: ${JSON.stringify({ error: { message: "Stopped." } })}\n\n`,
    ];
    assert.strictEqual(await getError(data), "Saetta AI: Stopped.");
  });

  it("reports an empty translation", async function () {
    responses = ["data: [DONE]\n\n"];
    assert.strictEqual(
      await getError(data),
      getString("service-saetta-error-empty"),
    );
  });
});
