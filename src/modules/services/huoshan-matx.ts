import { getString } from "../../utils/locale";
import { getPref } from "../../utils/prefs";
import type { TranslateService } from "./base";

const ENDPOINT =
  "https://openspeech.bytedance.com/api/v3/machine_translation/matx_translate";
const HELP_URL =
  "https://docs.volcengine.com/docs/doubao-voice/machine-translation-large-model-api-access-documentation?lang=zh";
const AUTO_SOURCE_PREF = "huoshan-matx.autoSource";
const LANGUAGES = new Set([
  "zh",
  "en",
  "ja",
  "ko",
  "fr",
  "de",
  "es",
  "pt",
  "ru",
  "ar",
  "it",
  "nl",
  "pl",
  "ro",
  "sv",
  "da",
  "nb",
  "fi",
  "hu",
  "cs",
  "hr",
  "el",
  "he",
  "tr",
  "uk",
  "th",
  "vi",
  "id",
  "ms",
  "tl",
  "hi",
  "zh-Hant",
]);

function parseSecret(secret: string) {
  const parts = secret.split("#").map((part) => part.trim());
  if (parts.length > 2 || parts.some((part) => !part || /\s/.test(part))) {
    return;
  }
  return { secret: parts.join("#"), key: parts[0], accessKey: parts[1] };
}

const LANGUAGE_ALIASES = new Map([
  ["iw", "he"],
  ["no", "nb"],
]);

function mapLanguage(language: string) {
  const [primary, variant] = language.toLowerCase().split("-");
  const code =
    primary === "zh" && ["hant", "hk", "mo", "tw"].includes(variant)
      ? "zh-Hant"
      : (LANGUAGE_ALIASES.get(primary) ?? primary);
  if (!LANGUAGES.has(code)) {
    throw getString("service-huoshan-matx-error-language", {
      args: { language },
    });
  }
  return code;
}

export const HuoshanMatx: TranslateService = {
  id: "huoshan-matx",
  type: "sentence",
  helpUrl: HELP_URL,
  defaultSecret: "",
  secretValidator(secret) {
    const parsed = parseSecret(secret);
    return {
      secret: parsed?.secret ?? secret,
      status: Boolean(parsed),
      info: getString(
        parsed ? "service-huoshan-matx-info" : "service-huoshan-matx-error-key",
      ),
    };
  },
  config(settings) {
    settings.addStaticRow("", {
      tag: "div",
      namespace: "html",
      styles: { maxWidth: "400px", whiteSpace: "pre-wrap" },
      properties: { textContent: getString("service-huoshan-matx-info") },
    });
    settings.addCheckboxSetting({
      prefKey: AUTO_SOURCE_PREF,
      nameKey: "service-huoshan-matx-auto-source",
    });
  },
  async translate(data) {
    const credentials = parseSecret(data.secret);
    if (!credentials) {
      throw getString("service-huoshan-matx-error-key");
    }
    if (!data.raw.trim()) {
      throw getString("service-huoshan-matx-error-empty");
    }

    const body = {
      source_language: getPref(AUTO_SOURCE_PREF)
        ? undefined
        : mapLanguage(data.langfrom),
      target_language: mapLanguage(data.langto),
      text_list: [data.raw],
    };
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Api-Resource-Id": "volc.speech.mt",
      "X-Api-Request-Id": Zotero.getMainWindow().crypto.randomUUID(),
    };
    if (credentials.accessKey) {
      headers["X-Api-App-Key"] = credentials.key;
      headers["X-Api-Access-Key"] = credentials.accessKey;
    } else {
      headers["X-Api-Key"] = credentials.key;
    }

    let xhr: XMLHttpRequest;
    try {
      xhr = await Zotero.HTTP.request("POST", ENDPOINT, {
        headers,
        body: JSON.stringify(body),
        responseType: "json",
        successCodes: false,
        followRedirects: false,
        errorDelayMax: 0,
        timeout: 60000,
        debug: false,
        logBodyLength: 0,
      });
    } catch {
      throw getString("service-huoshan-matx-error-network");
    }

    const code = xhr.response?.code;
    if (xhr.status === 0) {
      throw getString("service-huoshan-matx-error-network");
    }
    if (xhr.status === 401 || xhr.status === 403) {
      throw getString("service-huoshan-matx-error-auth");
    }
    if (xhr.status === 429) {
      throw getString("service-huoshan-matx-error-rate");
    }
    if (xhr.status === 413 || code === 45000130) {
      throw getString("service-huoshan-matx-error-length");
    }
    if (xhr.status !== 200) {
      throw getString("service-huoshan-matx-error-http", {
        args: { status: xhr.status },
      });
    }
    if (!Number.isSafeInteger(code)) {
      throw getString("service-huoshan-matx-error-response");
    }
    if (code !== 20000000) {
      throw getString("service-huoshan-matx-error-api", {
        args: { code: String(code) },
      });
    }
    const translation = xhr.response?.data?.translation_list?.[0]?.translation;
    if (typeof translation !== "string" || !translation.trim()) {
      throw getString("service-huoshan-matx-error-response");
    }
    data.result = translation;
  },
};
