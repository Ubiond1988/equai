const DEFAULT_MAX_OUTPUT_CHARS = 20_000;
const MAX_STREAM_BYTES = 2 * 1024 * 1024;

function parseEventData(raw, state, onUpdate, maxOutputChars) {
  const payload = raw.join("\n");
  if (!payload) return false;
  if (payload.trim() === "[DONE]") return true;
  let event;
  try {
    event = JSON.parse(payload);
  } catch {
    throw new Error("Il server locale ha inviato un evento SSE non valido.");
  }
  const delta = event?.choices?.[0]?.delta?.content;
  if (typeof delta === "string" && delta) {
    if (state.answer.length + delta.length > maxOutputChars) {
      throw new Error("La risposta locale supera il limite di sicurezza dello streaming.");
    }
    state.answer += delta;
    onUpdate(state.answer);
  }
  if (event?.usage && typeof event.usage === "object") state.usage = event.usage;
  return false;
}

/**
 * Read a local OpenAI-compatible SSE response.
 * Model output is treated as plain text; callers must render it with text nodes.
 */
export async function readOpenAIEventStream(
  response,
  onUpdate = () => {},
  { maxOutputChars = DEFAULT_MAX_OUTPUT_CHARS } = {}
) {
  if (!response?.body?.getReader || typeof onUpdate !== "function") {
    throw new Error("Il server locale non espone uno stream leggibile.");
  }
  if (!Number.isInteger(maxOutputChars) || maxOutputChars < 1 || maxOutputChars > DEFAULT_MAX_OUTPUT_CHARS) {
    throw new Error("Limite streaming non valido.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  const state = { answer: "", usage: {} };
  let pending = "";
  let eventData = [];
  let doneMarker = false;
  let streamEnded = false;
  let totalBytes = 0;

  function consumeLine(line) {
    const value = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (value === "") {
      const stop = parseEventData(eventData, state, onUpdate, maxOutputChars);
      eventData = [];
      return stop;
    }
    if (value.startsWith(":")) return false;
    const separator = value.indexOf(":");
    const field = separator < 0 ? value : value.slice(0, separator);
    let data = separator < 0 ? "" : value.slice(separator + 1);
    if (data.startsWith(" ")) data = data.slice(1);
    if (field === "data") eventData.push(data);
    return false;
  }

  try {
    while (!doneMarker) {
      const chunk = await reader.read();
      if (chunk.done) {
        streamEnded = true;
        pending += decoder.decode();
      } else {
        totalBytes += chunk.value?.byteLength || 0;
        if (totalBytes > MAX_STREAM_BYTES) {
          throw new Error("Lo stream locale supera il limite di sicurezza di 2 MiB.");
        }
        pending += decoder.decode(chunk.value, { stream: true });
      }
      const lines = pending.split("\n");
      pending = lines.pop() || "";
      for (const line of lines) {
        if (consumeLine(line)) {
          doneMarker = true;
          break;
        }
      }
      if (chunk.done) break;
    }

    if (!doneMarker) {
      if (pending) {
        if (consumeLine(pending)) doneMarker = true;
        pending = "";
      }
      if (!doneMarker && eventData.length) {
        doneMarker = parseEventData(eventData, state, onUpdate, maxOutputChars);
        eventData = [];
      }
    }
  } finally {
    if (!streamEnded && typeof reader.cancel === "function") {
      await reader.cancel().catch(() => {});
    }
    try { reader.releaseLock(); } catch {}
  }

  if (!state.answer.trim()) {
    throw new Error("Il server locale ha aperto lo stream ma non ha restituito testo.");
  }
  return {
    choices: [{ message: { content: state.answer } }],
    usage: state.usage
  };
}
