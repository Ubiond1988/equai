const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const appSource = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8")
  .replace(/^import \\{ calculateArithmeticChatPrompt \\} from ["']\\.\\/math-engine\\.mjs["'];\\s*/m, "");

class Element {
  constructor(value = "") {
    this.value = value;
    this.checked = false;
    this.disabled = false;
    this.textContent = "";
    this.children = [];
    this.listeners = {};
  }

  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }

  append(...children) {
    this.children.push(...children);
  }

  focus() {}
  scrollIntoView() {}
  setAttribute() {}
}

function createHarness({
  localUrl = "https://ollama.private",
  gatewayUrl = "https://gateway.private",
  token = "test-gateway-token",
  consent = true,
  localFirst = true,
  fetch,
  timers = [],
  chatPrompt = " hello ",
  calculateArithmeticChatPrompt = () => null
} = {}) {
  const ids = {
    brailleInput: new Element(),
    brailleOutput: new Element(),
    brailleNote: new Element(),
    hapticStatus: new Element(),
    chatInput: new Element(chatPrompt),
    chatMessages: new Element(),
    chatStatus: new Element(),
    sendChat: new Element(),
    ollamaUrl: new Element(localUrl),
    ollamaModel: new Element("qwen2.5:1.5b"),
    gatewayUrl: new Element(gatewayUrl),
    gatewayToken: new Element(token),
    cloudConsent: new Element(),
    localFirst: new Element(),
    convert: new Element(),
    textSize: new Element(),
    shortVibe: new Element(),
    rhythmVibe: new Element(),
    stopVibe: new Element()
  };
  ids.cloudConsent.checked = consent;
  ids.localFirst.checked = localFirst;
  const document = {
    getElementById: (id) => ids[id] || null,
    createElement: () => new Element()
  };
  const context = {
    document,
    navigator: {},
    location: { protocol: "file:" },
    window: {},
    fetch,
    AbortController,
    URL,
    setTimeout: (callback) => {
      const timer = { callback, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimeout: (timer) => {
      timer.cleared = true;
    },
    getComputedStyle: () => ({ fontSize: "16px" }),
    console,
    calculateArithmeticChatPrompt
  };
  vm.runInNewContext(appSource, context, { filename: "mobile/app.js" });
  return {
    ids,
    timers,
    send: () => ids.sendChat.listeners.click()
  };
}

function okResponse(content, extra = {}) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content } }],
      ...extra
    })
  };
}

test("uses Ollama first with the configured model and no cloud credentials", async () => {
  const requests = [];
  const harness = createHarness({
    fetch: async (url, options) => {
      requests.push({ url, options });
      return okResponse("risposta locale");
    }
  });

  await harness.send();

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "https://ollama.private/v1/chat/completions");
  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(JSON.parse(requests[0].options.body).model, "qwen2.5:1.5b");
  assert.equal(harness.ids.chatStatus.textContent, "Risposta ricevuta tramite Ollama locale.");
});

test("falls back to the cloud only after local failure and explicit consent", async () => {
  const requests = [];
  const harness = createHarness({
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (url.startsWith("https://ollama.private")) throw new Error("offline");
      return okResponse("risposta cloud");
    }
  });

  await harness.send();

  assert.deepEqual(requests.map(({ url }) => url), [
    "https://ollama.private/v1/chat/completions",
    "https://gateway.private/v1/chat/completions"
  ]);
  assert.equal(requests[1].options.headers.Authorization, "Bearer test-gateway-token");
  assert.equal(JSON.parse(requests[1].options.body).model, "auto");
  assert.equal(harness.ids.chatStatus.textContent, "Risposta ricevuta tramite Gateway cloud.");
});

test("respects cloud-first preference when explicitly selected", async () => {
  const requests = [];
  const harness = createHarness({
    localFirst: false,
    fetch: async (url) => {
      requests.push(url);
      return okResponse("risposta cloud");
    }
  });

  await harness.send();

  assert.deepEqual(requests, ["https://gateway.private/v1/chat/completions"]);
});

test("never sends a cloud request when consent is absent, even if Ollama fails", async () => {
  const requests = [];
  const harness = createHarness({
    consent: false,
    fetch: async (url) => {
      requests.push(url);
      throw new Error("offline");
    }
  });

  await harness.send();

  assert.deepEqual(requests, ["https://ollama.private/v1/chat/completions"]);
  assert.match(harness.ids.chatStatus.textContent, /manca il consenso esplicito/);
  assert.equal(harness.ids.chatMessages.children[0].children[1].textContent, "hello");
});

test("does not attempt cloud fallback without a Gateway token", async () => {
  const requests = [];
  const harness = createHarness({
    token: "",
    fetch: async (url) => {
      requests.push(url);
      throw new Error("offline");
    }
  });

  await harness.send();

  assert.deepEqual(requests, ["https://ollama.private/v1/chat/completions"]);
  assert.match(harness.ids.chatStatus.textContent, /inserisci il token del Gateway/);
});

test("a request timeout aborts Ollama and permits consented cloud fallback", async () => {
  const requests = [];
  const timers = [];
  const harness = createHarness({
    timers,
    fetch: (url, options) => {
      requests.push(url);
      if (url.startsWith("https://gateway.private")) return Promise.resolve(okResponse("risposta cloud"));
      return new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }
  });

  const pending = harness.send();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(requests.length, 1);
  timers[0].callback();
  await pending;

  assert.equal(requests.length, 2);
  assert.equal(harness.ids.chatStatus.textContent, "Risposta ricevuta tramite Gateway cloud.");
  assert.equal(timers[0].cleared, true);
});

test("empty local responses trigger fallback; empty cloud responses report failure", async () => {
  const requests = [];
  const harness = createHarness({
    fetch: async (url) => {
      requests.push(url);
      if (url.startsWith("https://ollama.private")) return okResponse("  ");
      return okResponse("");
    }
  });

  await harness.send();

  assert.equal(requests.length, 2);
  assert.match(harness.ids.chatStatus.textContent, /Connessione non riuscita tramite Gateway cloud/);
  assert.equal(harness.ids.chatMessages.children.length, 1);
  assert.equal(harness.ids.chatMessages.children[0].children[1].textContent, "hello");
});

test("network failures retain visible user messages but roll failed turns out of context", async () => {
  const bodies = [];
  const harness = createHarness({
    fetch: async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      throw new Error("network error");
    }
  });

  await harness.send();
  harness.ids.chatInput.value = "secondo messaggio";
  await harness.send();

  assert.equal(harness.ids.chatMessages.children.length, 2);
  assert.deepEqual(bodies.at(-1).messages, [{ role: "user", content: "secondo messaggio" }]);
  assert.equal(harness.ids.sendChat.disabled, false);
});

test("keeps gateway tokens and provider keys out of Ollama requests, messages, and status", async () => {
  const token = "sensitive-gateway-token";
  const providerKey = "server-only-provider-key";
  const requests = [];
  const harness = createHarness({
    token,
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (url.startsWith("https://ollama.private")) {
        return { ok: false, json: async () => ({ error: { message: token + providerKey } }) };
      }
      return { ok: false, json: async () => ({ error: { message: token + providerKey } }) };
    }
  });

  await harness.send();

  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(JSON.stringify(requests[0].options).includes(token), false);
  assert.equal(JSON.stringify(requests[1].options.body).includes(token), false);
  assert.equal(harness.ids.chatStatus.textContent.includes(token), false);
  assert.equal(harness.ids.chatStatus.textContent.includes(providerKey), false);
  assert.equal(harness.ids.chatMessages.children.some((message) =>
    JSON.stringify(message.children).includes(token + providerKey)), false);
});

test("rejects remote HTTP endpoints before sending a request", async () => {
  let calls = 0;
  const harness = createHarness({
    localUrl: "http://192.168.1.20:11434",
    fetch: async () => { calls += 1; return okResponse("unexpected"); }
  });
  await harness.send();
  assert.equal(calls, 0);
  assert.match(harness.ids.chatStatus.textContent, /usa HTTPS/);
});

test("rejects Gateway URLs containing embedded credentials", async () => {
  let calls = 0;
  const harness = createHarness({
    localUrl: "",
    gatewayUrl: "https://user:password@gateway.private",
    fetch: async () => { calls += 1; return okResponse("unexpected"); }
  });
  await harness.send();
  assert.equal(calls, 0);
  assert.match(harness.ids.chatStatus.textContent, /senza credenziali/);
});

test("malformed JSON from local endpoint triggers only an explicitly consented cloud fallback", async () => {
  const calls = [];
  const harness = createHarness({
    fetch: async (url) => {
      calls.push(url);
      if (url.startsWith("https://ollama.private")) return { ok: true, json: async () => { throw new SyntaxError("bad json"); } };
      return okResponse("cloud ok");
    }
  });
  await harness.send();
  assert.equal(calls.length, 2);
  assert.equal(harness.ids.chatStatus.textContent, "Risposta ricevuta tramite Gateway cloud.");
});



test("calculates a large arithmetic prompt locally without calling Ollama or Gateway", async () => {
  const { calculateArithmeticChatPrompt } = await import("../math-engine.mjs");
  const requests = [];
  const prompt = [
    "12345678901234567890 × 98765432109876543210",
    "",
    "Restituisci:",
    "1. Il risultato esatto.",
    "2. Il numero di cifre.",
    "3. Il metodo di calcolo.",
    "4. Conferma se hai usato il motore matematico deterministico o il modello linguistico."
  ].join("\\n");
  const harness = createHarness({
    localUrl: "",
    gatewayUrl: "",
    consent: false,
    chatPrompt: prompt,
    calculateArithmeticChatPrompt,
    fetch: async (url) => { requests.push(url); throw new Error("unexpected network call"); }
  });

  await harness.send();

  assert.deepEqual(requests, []);
  assert.equal(harness.ids.chatMessages.children.length, 2);
  const reply = harness.ids.chatMessages.children[1].children[1].textContent;
  const meta = harness.ids.chatMessages.children[1].children[2].textContent;
  assert.match(reply, /1219326311370217952237463801111263526900/);
  assert.match(reply, /Numero di cifre: 40/);
  assert.match(reply, /aritmetica esatta BigInt/);
  assert.match(reply, /Motore: deterministico locale/);
  assert.match(meta, /0 Neurons Cloudflare/);
  assert.match(meta, /Qwen non chiamato/);
  assert.match(harness.ids.chatStatus.textContent, /Nessuna richiesta a Qwen o al cloud/);
});
