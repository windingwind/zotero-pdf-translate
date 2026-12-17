import {
  buildPromptParts,
  buildThinkingParams,
  getPref,
  getString,
  getThinkingLevelOptions,
  isResponsesApiEndpoint,
  normalizeLLMEndpoint,
  stripThinkingTags,
} from "../../utils";
import { TranslateService } from "./base";
import { hasSourceTextPlaceholder } from "./gptPrompt";

type ID = "chatgpt" | "customgpt1" | "customgpt2" | "customgpt3" | "azuregpt";

function getCustomParams(
  prefix: string,
  extraFilterKeys: string[] = [],
): Record<string, any> {
  const storedCustomParams =
    (getPref(`${prefix}.customParams`) as string) || "{}";
  try {
    const customParams = JSON.parse(storedCustomParams);
    // Filter out parameters that are already defined (for both Chat Completions and Responses API)
    const standardParams = [
      "model",
      "messages",
      "input",
      "temperature",
      "stream",
      ...extraFilterKeys,
    ];
    return Object.fromEntries(
      Object.entries(customParams).filter(
        ([key]) => !standardParams.includes(key),
      ),
    );
  } catch (e) {
    return {};
  }
}

// Headers set by the plugin itself; custom headers with these names are ignored.
const STANDARD_REQUEST_HEADERS = [
  "content-type",
  "authorization",
  "api-key",
  "x-api-key",
  "anthropic-version",
];

function getCustomHeaders(prefix: string): Record<string, string> {
  const storedCustomHeaders =
    (getPref(`${prefix}.customHeaders`) as string) || "{}";
  try {
    const customHeaders = JSON.parse(storedCustomHeaders);
    return Object.fromEntries(
      Object.entries(customHeaders)
        .filter(
          ([key]) => !STANDARD_REQUEST_HEADERS.includes(key.toLowerCase()),
        )
        .map(([key, value]) => [key, String(value)]),
    );
  } catch (e) {
    return {};
  }
}

interface ParsedResponse {
  content: string;
  finished: boolean;
}

/**
 * Extract JSON payload strings from a streaming response chunk.
 * Buffers incomplete trailing lines/events across progress events and skips
 * empty lines, SSE comment/heartbeat lines (":"), and SSE metadata fields
 * ("event:", "id:", "retry:"). Joins multiple "data:" lines within the same
 * SSE event with "\n" per the SSE spec, emits "[DONE]" as a sentinel payload
 * when received, and emits plain NDJSON lines (e.g. Ollama) line by line.
 */
export function extractStreamPayloads(
  buffer: string,
  chunk: string,
  flush = false,
): { payloads: string[]; rest: string } {
  let combined = buffer + chunk;
  let pendingCr = "";
  if (!flush && combined.endsWith("\r")) {
    pendingCr = "\r";
    combined = combined.slice(0, -1);
  }
  combined = combined.replace(/\r\n?/g, "\n");
  const lines = combined.split("\n");
  const trailing = (flush ? "" : (lines.pop() ?? "")) + pendingCr;
  const payloads: string[] = [];
  let eventDataLines: string[] = [];
  let inSseEvent = false;

  const flushEvent = () => {
    if (eventDataLines.length > 0) {
      payloads.push(eventDataLines.join("\n"));
      eventDataLines = [];
    }
    inSseEvent = false;
  };

  for (const rawLine of lines) {
    if (!rawLine) {
      flushEvent();
      continue;
    }
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith(":")) continue;
    if (/^(?:event|id|retry):/i.test(trimmed)) {
      inSseEvent = true;
      continue;
    }
    if (trimmed.startsWith("data:")) {
      const payload = trimmed.slice(5).trimStart();
      if (payload === "[DONE]") {
        flushEvent();
        payloads.push("[DONE]");
        continue;
      }
      inSseEvent = true;
      eventDataLines.push(payload);
    } else if (!inSseEvent) {
      payloads.push(trimmed);
    }
  }

  if (flush) {
    flushEvent();
    return { payloads, rest: "" };
  }

  const unclosedEvent = eventDataLines
    .map((line) => `data: ${line}`)
    .join("\n");
  const rest = unclosedEvent
    ? trailing
      ? `${unclosedEvent}\n${trailing}`
      : `${unclosedEvent}\n`
    : trailing;

  return { payloads, rest };
}

/**
 * Parse streaming response for OpenAI Responses API
 * Event format: { "type": "response.output_text.delta", "delta": "text", ... }
 */
function parseResponsesApiStreamResponse(obj: any): ParsedResponse {
  const eventType = obj.type || "";

  // Text delta event - this is the main event for streaming text
  // Format: { "type": "response.output_text.delta", "delta": "In", ... }
  if (eventType === "response.output_text.delta") {
    return {
      content: obj.delta || "",
      finished: false,
    };
  }

  // Completion events
  if (
    eventType === "response.completed" ||
    eventType === "response.done" ||
    eventType === "response.failed" ||
    eventType === "response.incomplete"
  ) {
    return {
      content: "",
      finished: true,
    };
  }

  // Other events we don't need to extract content from:
  // response.created, response.in_progress, response.output_item.added,
  // response.content_part.added, response.output_text.done, etc.
  return { content: "", finished: false };
}

/**
 * Parse non-streaming response for OpenAI Responses API
 * Response format: { output: [{ type: "message", content: [{ type: "output_text", text: "..." }] }] }
 */
function parseResponsesApiNonStreamResponse(obj: any): string {
  if (obj.output && Array.isArray(obj.output)) {
    for (const item of obj.output) {
      if (item.type === "message" && item.content) {
        for (const content of item.content) {
          if (content.type === "output_text") {
            return content.text || "";
          }
        }
      }
    }
  }
  return "";
}

function parseStreamResponse(obj: any): ParsedResponse {
  // Handle Anthropic format (stream events carry a type field)
  if (typeof obj.type === "string") {
    if (obj.type === "content_block_delta") {
      return {
        content: obj.delta?.text || "",
        finished: false,
      };
    }
    if (obj.type === "message_stop") {
      return { content: "", finished: true };
    }
    // message_start, content_block_start/stop, ping, etc.
    return { content: "", finished: false };
  }
  // Handle OpenAI format (choices array with delta)
  if (obj.choices && obj.choices[0]) {
    const choice = obj.choices[0];
    return {
      content: choice.delta?.content || "",
      finished:
        choice.finish_reason !== undefined && choice.finish_reason !== null,
    };
  }
  // Handle Ollama native format (direct message)
  else if (obj.message) {
    return {
      content: obj.message.content || "",
      finished: obj.done === true,
    };
  }
  return { content: "", finished: false };
}

function parseNonStreamResponse(obj: any): string {
  // Handle Anthropic format (content blocks; thinking blocks are skipped)
  if (Array.isArray(obj.content)) {
    const textBlock = obj.content.find(
      (block: { type?: string; text?: string }) => block.type === "text",
    );
    return textBlock?.text || "";
  }
  // Handle OpenAI format (choices array)
  if (obj.choices && obj.choices[0]) {
    return obj.choices[0].message.content || "";
  }
  // Handle Ollama native format (direct message)
  else if (obj.message && obj.message.content) {
    return obj.message.content;
  }
  return "";
}

const gptTranslate = async function (
  apiURL: string,
  model: string,
  temperature: number,
  prefix: string,
  data: Parameters<TranslateService["translate"]>[0],
  stream?: boolean,
  apiFormat?: string,
  thinkingLevel?: string,
) {
  function transformContent(
    langFrom: string,
    langTo: string,
    sourceText: string,
  ) {
    return buildPromptParts(
      `${prefix}.prompt`,
      langFrom,
      langTo,
      sourceText,
      data,
    );
  }

  const streamMode = stream ?? true;
  const useAnthropicApi = apiFormat === "anthropic";
  const useResponsesApi = !useAnthropicApi && isResponsesApiEndpoint(apiURL);

  const refreshHandler = addon.api.getTemporaryRefreshHandler({ task: data });

  //It takes some time to translate, so set the text to "Translating" before the request
  if (streamMode === false) {
    data.result = getString("status-translating");
    refreshHandler();
  }

  /**
   * The requestObserver callback, under streaming mode
   * @param xmlhttp
   */
  const streamCallback = (xmlhttp: XMLHttpRequest) => {
    let preLength = 0;
    let result = "";
    let buffer = ""; // Buffer to store incomplete trailing lines/events across chunks
    let streamFinished = false;

    const consumePayloads = (payloads: string[]) => {
      for (const payload of payloads) {
        if (streamFinished) break;
        if (payload === "[DONE]") {
          streamFinished = true;
          break;
        }
        try {
          const obj = JSON.parse(payload);
          const { content, finished } = useResponsesApi
            ? parseResponsesApiStreamResponse(obj)
            : parseStreamResponse(obj);

          result += content;
          if (finished) {
            streamFinished = true;
            break;
          }
        } catch {
          // Skip malformed or non-JSON payloads
          continue;
        }
      }
    };

    xmlhttp.onprogress = (e: any) => {
      // Only concatenate the new strings
      const newResponse = e.target.response.slice(preLength);
      preLength = e.target.response.length;

      const { payloads, rest } = extractStreamPayloads(
        buffer,
        newResponse,
        false,
      );
      buffer = rest;
      consumePayloads(payloads);

      // Clear timeouts caused by stream transfers
      if (e.target.timeout) {
        e.target.timeout = 0;
      }

      // Remove \n\n from the beginning of the data
      data.result = stripThinkingTags(result.replace(/^\n\n/, ""));

      refreshHandler();
    };

    xmlhttp.onload = () => {
      const tail =
        typeof xmlhttp.response === "string"
          ? xmlhttp.response.slice(preLength)
          : "";
      preLength += tail.length;
      const { payloads } = extractStreamPayloads(buffer, tail, true);
      buffer = "";
      if (payloads.length > 0) {
        consumePayloads(payloads);
        data.result = stripThinkingTags(result.replace(/^\n\n/, ""));
        refreshHandler();
      }
    };
  };

  /**
   * The requestObserver callback, under non-streaming mode
   * @param xmlhttp
   */
  const nonStreamCallback = (xmlhttp: XMLHttpRequest) => {
    // Non-streaming logic: Handle the complete response at once
    xmlhttp.onload = () => {
      // console.debug("GPT response received");
      try {
        const responseObj = JSON.parse(xmlhttp.responseText);
        const resultContent = useResponsesApi
          ? parseResponsesApiNonStreamResponse(responseObj)
          : parseNonStreamResponse(responseObj);
        data.result = stripThinkingTags(resultContent.replace(/^\n\n/, ""));
      } catch (error) {
        // throw `Failed to parse response: ${error}`;
        return;
      }

      // Trigger UI updates after receiving the full response
      refreshHandler();
    };
  };

  // Thinking parameters are dialect-specific; custom params are filtered
  // against them so Custom Request stays usable as an escape hatch on
  // endpoints whose provider is not detected
  const thinkingParams = buildThinkingParams(
    apiURL,
    model,
    thinkingLevel ?? "default",
  );

  // Build request body based on API format
  const { system, user } = transformContent(
    data.langfrom,
    data.langto,
    data.raw,
  );
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];

  const requestBody = useAnthropicApi
    ? {
        model: model,
        max_tokens: 4000,
        system: system,
        messages: [{ role: "user", content: user }],
        temperature: temperature,
        stream: streamMode,
        ...getCustomParams(prefix, ["max_tokens"]),
      }
    : useResponsesApi
      ? {
          model: model,
          input: messages,
          temperature: temperature,
          stream: streamMode,
          ...thinkingParams,
          ...getCustomParams(prefix, Object.keys(thinkingParams)),
        }
      : {
          model: model,
          messages: messages,
          temperature: temperature,
          stream: streamMode,
          ...thinkingParams,
          ...getCustomParams(prefix, Object.keys(thinkingParams)),
        };

  const requestHeaders = {
    ...(useAnthropicApi
      ? {
          "Content-Type": "application/json",
          "anthropic-version": "2023-06-01",
          "x-api-key": data.secret,
        }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.secret}`,
          "api-key": data.secret,
        }),
    ...getCustomHeaders(prefix),
  };

  const xhr = await Zotero.HTTP.request("POST", apiURL, {
    headers: requestHeaders,
    body: JSON.stringify(requestBody),
    responseType: "text",
    requestObserver: (xmlhttp: XMLHttpRequest) => {
      if (streamMode) {
        streamCallback(xmlhttp);
      } else {
        nonStreamCallback(xmlhttp);
      }
    },
  });
  if (xhr?.status !== 200) {
    throw `Request error: ${xhr?.status}`;
  }
  // data.result = xhr.response.choices[0].message.content.substr(2);
};

function createGPTService(id: ID): TranslateService {
  const checkSecret = id === "azuregpt" || id === "chatgpt";

  // For compatibility reasons, in older versions, the preference key was `chatGPT`, rather than matching the ID.
  // customGPT1-3 use the same keys as chatGPT, with empty endpoints by default.
  const prefPrefix = id.replace("gpt", "GPT") as
    | "chatGPT"
    | "customGPT1"
    | "customGPT2"
    | "customGPT3"
    | "azureGPT";

  return {
    id,
    type: "sentence",
    helpUrl:
      id === "azuregpt"
        ? "https://learn.microsoft.com/en-us/azure/ai-foundry/openai/reference#chat-completions"
        : "https://gist.github.com/GrayXu/f1b72353b4b0493d51d47f0f7498b67b",

    ...(checkSecret && {
      defaultSecret: "",
      secretValidator(secret: string) {
        if (id === "chatgpt") {
          const status = /^sk-[A-Za-z0-9_-]{32,}$/.test(secret);
          const empty = secret.length === 0;
          return {
            secret,
            status,
            info: empty
              ? "The secret is not set."
              : status
                ? "Click the button to check connectivity."
                : "The secret key format is invalid.",
          };
        }

        if (id === "azuregpt") {
          const flag = Boolean(secret);
          return {
            secret,
            status: flag,
            info: flag ? "" : "The secret is not set.",
          };
        }

        const status = secret.length > 0;
        return {
          secret,
          status,
          info: status
            ? "Click the button to check connectivity."
            : "The secret key format is invalid.",
        };
      },
    }),

    async translate(data) {
      switch (id) {
        case "azuregpt": {
          const endPoint = getPref("azureGPT.endPoint") as string;
          const apiVersion = getPref("azureGPT.apiVersion");
          const model = getPref("azureGPT.model") as string;
          const temperature = parseFloat(
            getPref("azureGPT.temperature") as string,
          );
          const stream = getPref("azureGPT.stream") as boolean;
          const thinkingLevel = getPref("azureGPT.thinkingLevel") as string;

          const apiURL = new URL(endPoint);
          apiURL.pathname = `/openai/deployments/${model}/chat/completions`;
          apiURL.search = `api-version=${apiVersion}`;

          return await gptTranslate(
            apiURL.href,
            model,
            temperature,
            "azureGPT",
            data,
            stream,
            undefined,
            thinkingLevel,
          );
        }

        case "chatgpt":
        case "customgpt1":
        case "customgpt2":
        case "customgpt3": {
          const model = getPref(`${prefPrefix}.model`) as string;
          const temperature = parseFloat(
            getPref(`${prefPrefix}.temperature`) as string,
          );
          const stream = getPref(`${prefPrefix}.stream`) as boolean;
          const apiFormat =
            prefPrefix === "customGPT1" ||
            prefPrefix === "customGPT2" ||
            prefPrefix === "customGPT3"
              ? (getPref(`${prefPrefix}.apiFormat`) as string)
              : undefined;
          // Users paste the base URL from the provider docs, expand it to the
          // resource path the selected API format needs.
          const apiURL = normalizeLLMEndpoint(
            getPref(`${prefPrefix}.endPoint`) as string,
            apiFormat,
          );
          const thinkingLevel = getPref(
            `${prefPrefix}.thinkingLevel`,
          ) as string;

          return await gptTranslate(
            apiURL,
            model,
            temperature,
            prefPrefix,
            data,
            stream,
            apiFormat,
            thinkingLevel,
          );
        }

        default:
          break;
      }
    },

    config(settings) {
      const servicePrefix = id === "azuregpt" ? "azuregpt" : "chatgpt";

      settings
        .addTextSetting({
          prefKey: `${prefPrefix}.endPoint`,
          nameKey: `service-${servicePrefix}-dialog-endPoint`,
        })
        .addTextSetting({
          prefKey: `${prefPrefix}.model`,
          nameKey: `service-${servicePrefix}-dialog-model`,
        })
        .addNumberSetting({
          prefKey: `${prefPrefix}.temperature`,
          nameKey: `service-${servicePrefix}-dialog-temperature`,
          min: 0,
          max: 2,
          step: 0.1,
        });

      if (
        id === "azuregpt" &&
        prefPrefix === "azureGPT" &&
        servicePrefix === "azuregpt"
      ) {
        settings.addTextSetting({
          prefKey: `${prefPrefix}.apiVersion`,
          nameKey: `service-${servicePrefix}-dialog-apiVersion`,
          hidden: id !== "azuregpt",
        });
      }
      if (
        prefPrefix === "customGPT1" ||
        prefPrefix === "customGPT2" ||
        prefPrefix === "customGPT3"
      ) {
        settings
          .addSelectSetting({
            prefKey: `${prefPrefix}.apiFormat`,
            nameKey: "service-chatgpt-dialog-apiFormat",
            options: [
              {
                value: "openai",
                label: getString("service-dialog-api-format-openai"),
              },
              {
                value: "anthropic",
                label: getString("service-dialog-api-format-anthropic"),
              },
            ],
          })
          .addStaticRow("", {
            tag: "div",
            namespace: "html",
            styles: {
              color: "var(--fill-secondary)",
              fontSize: "0.9em",
              maxWidth: "400px",
            },
            properties: {
              textContent: getString("service-gpt-dialog-apiFormat-hint"),
            },
          });
      }

      settings
        .addTextAreaSetting({
          prefKey: `${prefPrefix}.prompt`,
          nameKey: `service-${servicePrefix}-dialog-prompt`,
          placeholder: getString(`service-${servicePrefix}-dialog-prompt`),
        })
        .addStaticRow("", {
          tag: "div",
          namespace: "html",
          styles: {
            color: "var(--fill-secondary)",
            fontSize: "0.9em",
            maxWidth: "400px",
          },
          properties: {
            textContent: getString("service-gpt-dialog-prompt-hint", {
              args: {
                variables: "${langFrom}, ${langTo}, ${sourceText}",
                required: "${sourceText}",
              },
            }),
          },
        })
        .addCheckboxSetting({
          prefKey: `${prefPrefix}.stream`,
          nameKey: `service-${servicePrefix}-dialog-stream`,
        })
        .addSelectSetting({
          prefKey: `${prefPrefix}.thinkingLevel`,
          nameKey: `service-${servicePrefix}-dialog-thinkingLevel`,
          options: getThinkingLevelOptions(),
        })
        .addStaticRow("", {
          tag: "div",
          namespace: "html",
          styles: {
            color: "var(--fill-secondary)",
            fontSize: "0.9em",
            maxWidth: "400px",
          },
          properties: {
            textContent: getString("service-gpt-dialog-thinkingLevel-hint"),
          },
        })
        .addCustomParamsSetting({
          prefKey: `${prefPrefix}.customParams`,
          nameKey: `service-${servicePrefix}-dialog-custom-request`,
          desc: getString(
            `service-${servicePrefix}-dialog-custom-request-description`,
          ),
        })
        .addCustomHeadersSetting({
          prefKey: `${prefPrefix}.customHeaders`,
          nameKey: `service-${servicePrefix}-dialog-custom-headers`,
        })
        .onSave((data) => {
          const prompt = String(data[`${prefPrefix}.prompt`] || "");
          return hasSourceTextPlaceholder(prompt)
            ? true
            : getString("service-gpt-dialog-prompt-required", {
                args: { placeholder: "${sourceText}" },
              });
        });
    },
  };
}

export const ChatGPT = createGPTService("chatgpt");
export const customGPT1 = createGPTService("customgpt1");
export const customGPT2 = createGPTService("customgpt2");
export const customGPT3 = createGPTService("customgpt3");
export const azureGPT = createGPTService("azuregpt");
