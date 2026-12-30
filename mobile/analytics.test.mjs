import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate as flushMicrotasks } from "node:timers/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("./analytics.js", import.meta.url), "utf8");

function makeBrowser() {
  const values = new Map([["equai.analyticsConsent", "no"]]);
  const captures = [];
  const counts = { optIn: 0, optOut: 0, reset: 0 };
  const handlers = new Map();
  let scriptLoads = 0;
  let initConfig = null;

  const checkbox = {
    checked: false,
    addEventListener(type, handler) {
      handlers.set("analyticsConsent:" + type, handler);
    }
  };

  const dictate = {
    addEventListener(type, handler) {
      handlers.set("dictate:" + type, handler);
    }
  };

  const stopSpeech = {
    addEventListener(type, handler) {
      handlers.set("stopSpeech:" + type, handler);
    }
  };

  const window = {
    posthog: undefined,
    setTimeout() {
      return 1;
    },
    clearTimeout() {}
  };

  const document = {
    getElementById(id) {
      return ({
        analyticsConsent: checkbox,
        dictate,
        stopSpeech
      })[id] || null;
    },
    createElement(tagName) {
      return { tagName };
    },
    head: {
      appendChild(script) {
        scriptLoads += 1;
        assert.equal(script.src, "https://eu-assets.i.posthog.com/static/array.js");

        const queuedInit = window.posthog?._i?.at(-1);
        assert.ok(queuedInit, "PostHog init must be queued before array.js loads");
        initConfig = queuedInit[1];

        const client = {
          __loaded: true,
          capture(name, properties) {
            captures.push({
              name,
              properties: JSON.parse(JSON.stringify(properties))
            });
          },
          opt_in_capturing() {
            counts.optIn += 1;
          },
          opt_out_capturing() {
            counts.optOut += 1;
          },
          reset() {
            counts.reset += 1;
          }
        };

        window.posthog = client;
        initConfig.loaded(client);
        script.onload?.();
      }
    }
  };

  const localStorage = {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };

  vm.runInNewContext(source, {
    window,
    document,
    localStorage,
    console: { warn() {} }
  }, { filename: "analytics.js" });

  return {
    window,
    checkbox,
    captures,
    counts,
    handlers,
    get scriptLoads() { return scriptLoads; },
    get initConfig() { return initConfig; },
    consent() { return localStorage.getItem("equai.analyticsConsent"); }
  };
}

test("PostHog loads only after opt-in, tracks allowlisted actions, and supports revocation/re-consent", async () => {
  const browser = makeBrowser();

  assert.equal(browser.checkbox.checked, false);
  assert.equal(browser.scriptLoads, 0, "the SDK must not load before consent");

  browser.window.EquaAIMetrics.capture("chat_sent");
  await flushMicrotasks();
  assert.equal(browser.scriptLoads, 0, "events must be ignored before consent");

  browser.checkbox.checked = true;
  browser.handlers.get("analyticsConsent:change")();
  await flushMicrotasks();

  assert.equal(browser.consent(), "yes");
  assert.equal(browser.scriptLoads, 1);
  assert.equal(browser.initConfig.autocapture, false);
  assert.equal(browser.initConfig.capture_pageview, false);
  assert.equal(browser.initConfig.disable_session_recording, true);
  assert.equal(browser.counts.optIn, 1);
  assert.deepEqual(browser.captures.map(event => event.name), ["equai_pwa_open"]);

  browser.window.EquaAIMetrics.capture("chat_sent", { message: "must not be sent" });
  browser.window.EquaAIMetrics.capture("unapproved_event");
  browser.handlers.get("dictate:click")();
  await flushMicrotasks();

  assert.deepEqual(
    browser.captures.map(event => event.name),
    ["equai_pwa_open", "equai_chat_sent", "equai_voice_start"]
  );
  for (const event of browser.captures) {
    assert.deepEqual(event.properties, { app_area: "mobile_pwa" });
  }

  browser.checkbox.checked = false;
  browser.handlers.get("analyticsConsent:change")();
  assert.equal(browser.consent(), "no");
  assert.equal(browser.counts.optOut, 1);
  assert.equal(browser.counts.reset, 1);

  browser.window.EquaAIMetrics.capture("chat_response");
  await flushMicrotasks();
  assert.equal(browser.captures.length, 3, "revoked consent must stop event capture");

  browser.checkbox.checked = true;
  browser.handlers.get("analyticsConsent:change")();
  await flushMicrotasks();

  assert.equal(browser.consent(), "yes");
  assert.equal(browser.counts.optIn, 2, "re-consent must explicitly opt back in");
  assert.deepEqual(
    browser.captures.map(event => event.name),
    ["equai_pwa_open", "equai_chat_sent", "equai_voice_start", "equai_pwa_open"]
  );
});
