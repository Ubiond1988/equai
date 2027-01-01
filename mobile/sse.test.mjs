import test from "node:test";
import assert from "node:assert/strict";
import { readOpenAIEventStream } from "./sse.mjs";

function makeSseResponse(chunks, contentType = "text/event-stream; charset=utf-8") {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    }
  });
  return new Response(stream, { status: 200, headers: { "content-type": contentType } });
}

function event(content) {
  return "data: " + JSON.stringify({
    choices: [{ delta: { content } }]
  }) + "\n\n";
}

test("reads OpenAI SSE deltas across split chunks and returns combined text", async () => {
  const source = event("Ciao ") + event("EquaAI.") + "data: [DONE]\n\n";
  const chunks = [];
  for (let i = 0; i < source.length; i += 7) chunks.push(source.slice(i, i + 7));
  const updates = [];
  const result = await readOpenAIEventStream(makeSseResponse(chunks), (text) => updates.push(text));
  assert.equal(result.choices[0].message.content, "Ciao EquaAI.");
  assert.deepEqual(updates, ["Ciao ", "Ciao EquaAI."]);
});

test("supports CRLF, comments, event fields and usage frames", async () => {
  const chunks = [
    ": keep-alive\r\n",
    "event: message\r\n",
    'data: {"choices":[{"delta":{"content":"391"}}]}\r\n\r\n',
    'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":1}}\r\n\r\n',
    "data: [DONE]\r\n\r\n"
  ];
  const result = await readOpenAIEventStream(makeSseResponse(chunks), () => {});
  assert.equal(result.choices[0].message.content, "391");
  assert.deepEqual(result.usage, { prompt_tokens: 12, completion_tokens: 1 });
});

test("flushes a final event even when the server omits the final blank line", async () => {
  const result = await readOpenAIEventStream(
    makeSseResponse(['data: {"choices":[{"delta":{"content":"fine"}}]}']),
    () => {}
  );
  assert.equal(result.choices[0].message.content, "fine");
});

test("stops at the explicit DONE event and does not append later data", async () => {
  const result = await readOpenAIEventStream(
    makeSseResponse([event("ok") + "data: [DONE]\n\n" + event("MUST NOT APPEAR")]),
    () => {}
  );
  assert.equal(result.choices[0].message.content, "ok");
});

test("rejects malformed JSON events rather than silently accepting a partial answer", async () => {
  await assert.rejects(
    readOpenAIEventStream(makeSseResponse(["data: {not-json}\n\n"]), () => {}),
    /evento SSE non valido/
  );
});

test("rejects empty streams and responses without a readable body", async () => {
  await assert.rejects(readOpenAIEventStream(makeSseResponse([]), () => {}), /non ha restituito testo/);
  await assert.rejects(readOpenAIEventStream(new Response(null), () => {}), /stream leggibile/);
});

test("enforces the output size limit before displaying unbounded model text", async () => {
  const chunks = [event("x".repeat(90)), "data: [DONE]\n\n"];
  await assert.rejects(
    readOpenAIEventStream(makeSseResponse(chunks), () => {}, { maxOutputChars: 50 }),
    /limite di sicurezza/
  );
});

test("rejects invalid limits and non-function update callbacks", async () => {
  const response = makeSseResponse([event("ok")]);
  await assert.rejects(readOpenAIEventStream(response, () => {}, { maxOutputChars: 20_001 }), /Limite streaming/);
  await assert.rejects(readOpenAIEventStream(makeSseResponse([event("ok")]), null), /stream leggibile/);
});
