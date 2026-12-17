import { extractStreamPayloads } from "../src/modules/services/gpt";

describe("GPT streaming SSE framing", function () {
  it("ignores leading SSE comment frames before the first data chunk", function () {
    const step1 = extractStreamPayloads("", ": keepalive\n\n", false);
    assert.deepEqual(step1.payloads, []);
    assert.equal(step1.rest, "");

    const step2 = extractStreamPayloads(
      step1.rest,
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      false,
    );
    assert.deepEqual(step2.payloads, [
      '{"choices":[{"delta":{"content":"Hello"}}]}',
    ]);
    assert.equal(step2.rest, "");
  });

  it("ignores interleaved SSE comments and emits [DONE] sentinel", function () {
    const chunk = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}',
      "",
      ": keepalive",
      ": OPENROUTER PROCESSING",
      "",
      'data: {"choices":[{"delta":{"content":" world"},"finish_reason":"stop"}]}',
      "",
      "data: [DONE]",
      "",
    ].join("\n");

    const { payloads, rest } = extractStreamPayloads("", chunk, false);
    assert.deepEqual(payloads, [
      '{"choices":[{"delta":{"content":"Hello"}}]}',
      '{"choices":[{"delta":{"content":" world"},"finish_reason":"stop"}]}',
      "[DONE]",
    ]);
    assert.equal(rest, "");
  });

  it("joins multi-line data events and handles CR-only line endings", function () {
    const part1 = 'data: {"choices":\rdata: [{"delta":{"content":"Multi"}}]}';
    const step1 = extractStreamPayloads("", part1, false);
    assert.deepEqual(step1.payloads, []);

    const step2 = extractStreamPayloads(step1.rest, "\r\n\r\n", false);
    assert.deepEqual(step2.payloads, [
      '{"choices":\n[{"delta":{"content":"Multi"}}]}',
    ]);
    assert.equal(step2.rest, "");
  });

  it("handles CRLF line endings, data: without space, and SSE control fields", function () {
    const chunk =
      "event: content_block_delta\r\n" +
      "id: evt_1\r\n" +
      "retry: 3000\r\n" +
      'data:{"type":"content_block_delta","delta":{"text":"Law"}}\r\n\r\n';

    const { payloads, rest } = extractStreamPayloads("", chunk, false);
    assert.deepEqual(payloads, [
      '{"type":"content_block_delta","delta":{"text":"Law"}}',
    ]);
    assert.equal(rest, "");
  });

  it("reassembles lines split across arbitrary chunk boundaries", function () {
    const parts = [
      ": keep",
      "alive\r",
      "\nda",
      'ta: {"choices":[{"del',
      'ta":{"content":"Law"}}]}\n\ndata: [DONE]\n\n',
    ];

    let rest = "";
    const collected: string[] = [];
    for (const part of parts) {
      const out = extractStreamPayloads(rest, part, false);
      collected.push(...out.payloads);
      rest = out.rest;
    }

    assert.deepEqual(collected, [
      '{"choices":[{"delta":{"content":"Law"}}]}',
      "[DONE]",
    ]);
    assert.equal(rest, "");
  });

  it("handles CRLF split across chunk boundaries inside a multi-line data event", function () {
    const step1 = extractStreamPayloads("", 'data: {"choices":\r', false);
    assert.deepEqual(step1.payloads, []);

    const step2 = extractStreamPayloads(
      step1.rest,
      "\ndata: []}\r\n\r\n",
      false,
    );
    assert.deepEqual(step2.payloads, ['{"choices":\n[]}']);
    assert.equal(step2.rest, "");
  });

  it("treats only empty lines as SSE event delimiters, not whitespace-only lines", function () {
    const chunk = 'data: {"choices":\r\n \r\ndata: []}\r\n\r\n';
    const { payloads, rest } = extractStreamPayloads("", chunk, false);
    assert.deepEqual(payloads, ['{"choices":\n[]}']);
    assert.equal(rest, "");
  });

  it("flushes a trailing payload without a final newline on stream end", function () {
    const step1 = extractStreamPayloads(
      "",
      'data: {"choices":[{"delta":{"content":"End"}}]}',
      false,
    );
    assert.deepEqual(step1.payloads, []);

    const step2 = extractStreamPayloads(step1.rest, "", true);
    assert.deepEqual(step2.payloads, [
      '{"choices":[{"delta":{"content":"End"}}]}',
    ]);
    assert.equal(step2.rest, "");
  });

  it("preserves Ollama native NDJSON lines across chunks", function () {
    const step1 = extractStreamPayloads(
      "",
      '{"message":{"content":"Hi"},"done":false}\n{"message":{"content":"!"',
      false,
    );
    assert.deepEqual(step1.payloads, [
      '{"message":{"content":"Hi"},"done":false}',
    ]);

    const step2 = extractStreamPayloads(step1.rest, '},"done":true}\n', false);
    assert.deepEqual(step2.payloads, [
      '{"message":{"content":"!"},"done":true}',
    ]);
    assert.equal(step2.rest, "");
  });
});
