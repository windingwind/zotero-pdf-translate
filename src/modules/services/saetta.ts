import { getString } from "../../utils/locale";
import type { TranslateService } from "./base";
import { extractStreamPayloads } from "./gpt";

const ENDPOINT = "https://saettaai.com/api/v1/chat/completions";
const HELP_URL = "https://saettaai.com/account?tab=keys";

const INSTRUCTION = [
  "You translate passages from academic papers. Use the terms of the field.",
  "Keep formulas, symbols, numbers, units, citations and names as they are.",
  "Join words and lines that the PDF layout has broken apart.",
  "Reply with the translation and nothing else.",
].join(" ");

// The request stands after the passage, so a question or an instruction inside
// the passage is translated like the rest.
function getMessage(raw: string, langFrom: string, langTo: string) {
  return `<passage>\n${raw}\n</passage>\n\nTranslate the passage above from ${langFrom} to ${langTo}, every sentence of it.`;
}

/** The API explains errors in plain words, e.g. how to replace a deleted key. */
function getErrorMessage(status: number, body: string) {
  try {
    const message = JSON.parse(body).error.message;
    if (typeof message === "string" && message) {
      return `Saetta AI: ${message}`;
    }
  } catch {
    // Not a JSON error, fall through to the status
  }
  return `Request error: ${status}`;
}

export const Saetta: TranslateService = {
  id: "saetta",
  type: "sentence",
  helpUrl: HELP_URL,

  defaultSecret: "",
  secretValidator(secret) {
    const key = secret.trim();
    const status = key.length > 0 && !/\s/.test(key);
    return {
      secret: key,
      status,
      info: getString(
        status ? "service-saetta-info" : "service-saetta-error-key",
      ),
    };
  },

  async translate(data) {
    const key = data.secret.trim();
    if (!key) {
      throw getString("service-saetta-error-key");
    }

    const refreshHandler = addon.api.getTemporaryRefreshHandler({ task: data });
    let seen = 0;
    let buffer = "";
    let result = "";
    let streamError = "";

    const consume = (response: string, flush: boolean) => {
      const { payloads, rest } = extractStreamPayloads(
        buffer,
        response.slice(seen),
        flush,
      );
      seen = response.length;
      buffer = rest;
      for (const payload of payloads) {
        if (payload === "[DONE]") continue;
        const chunk = JSON.parse(payload);
        if (chunk.error) {
          streamError = getErrorMessage(200, payload);
        }
        result += chunk.choices?.[0]?.delta?.content ?? "";
      }
    };

    const xhr = await Zotero.HTTP.request("POST", ENDPOINT, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "saetta-ai",
        reasoning_effort: "minimal",
        temperature: 0.2,
        stream: true,
        messages: [
          { role: "system", content: INSTRUCTION },
          {
            role: "user",
            content: getMessage(data.raw, data.langfrom, data.langto),
          },
        ],
      }),
      responseType: "text",
      // Errors are reported below with the explanation from the response
      successCodes: false,
      requestObserver: (request: XMLHttpRequest) => {
        request.onprogress = () => {
          if (request.status !== 200) return;
          // The answer has started, so the request no longer times out
          request.timeout = 0;
          consume(request.responseText, false);
          data.result = result.trimStart();
          refreshHandler();
        };
      },
    });

    if (xhr.status !== 200) {
      throw getErrorMessage(xhr.status, xhr.responseText);
    }
    consume(xhr.responseText, true);
    if (streamError) {
      throw streamError;
    }
    if (!result.trim()) {
      throw getString("service-saetta-error-empty");
    }
    data.result = result.trim();
  },
};
