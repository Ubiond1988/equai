import test from "node:test";
import assert from "node:assert/strict";
import { createNativeDeviceFacade } from "./native-device-facade.mjs";

test("PWA never calls Android bridge methods", async () => {
  let calls = 0;
  const facade = createNativeDeviceFacade(
    { isNativePlatform: () => false, getPlatform: () => "web" },
    { getCapabilities: async () => { calls += 1; return {}; } }
  );
  assert.equal(facade.isAvailable(), false);
  await assert.rejects(() => facade.getCapabilities(), /richiede l'app Android/i);
  assert.equal(calls, 0);
});

test("Android facade routes only the requested method to the native plugin", async () => {
  const calls = [];
  const plugin = {
    getCapabilities: async () => { calls.push("getCapabilities"); return { platform: "android" }; },
    sampleSensor: async options => { calls.push(["sampleSensor", options]); return { values: [1, 2, 3] }; }
  };
  const facade = createNativeDeviceFacade(
    { isNativePlatform: () => true, getPlatform: () => "android" },
    plugin
  );
  assert.equal(facade.isAvailable(), true);
  assert.deepEqual(await facade.getCapabilities(), { platform: "android" });
  assert.deepEqual(await facade.sampleSensor({ sensor: "accelerometer" }), { values: [1, 2, 3] });
  assert.deepEqual(calls, ["getCapabilities", ["sampleSensor", { sensor: "accelerometer" }]]);
});

test("non-Android native platforms do not use the Android adapter", async () => {
  const facade = createNativeDeviceFacade(
    { isNativePlatform: () => true, getPlatform: () => "ios" },
    { getCapabilities: async () => ({}) }
  );
  assert.equal(facade.isAvailable(), false);
  await assert.rejects(() => facade.getCapabilities(), /Android/i);
});

test("missing plugin methods fail with an explicit compatibility message", async () => {
  const facade = createNativeDeviceFacade(
    { isNativePlatform: () => true, getPlatform: () => "android" },
    {}
  );
  await assert.rejects(() => facade.testTorch(), /non è disponibile/i);
});

test("native events are forwarded only from the Android bridge", async () => {
  let observed = "";
  const facade = createNativeDeviceFacade(
    { isNativePlatform: () => true, getPlatform: () => "android" },
    { addListener: async (name, callback) => { observed = name; callback({ active: true }); return { remove() {} }; } }
  );
  let eventValue = false;
  await facade.addListener("nfcStatus", event => { eventValue = event.active; });
  assert.equal(observed, "nfcStatus");
  assert.equal(eventValue, true);
});
