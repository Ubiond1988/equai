import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const plugin = await readFile(new URL("../native/android/EquaAIDevicePlugin.java", import.meta.url), "utf8");
const manifestBuilder = await readFile(new URL("./prepare-android-native.mjs", import.meta.url), "utf8");
const hub = await readFile(new URL("../mobile/device-hub.mjs", import.meta.url), "utf8");

test("native adapter declares least-privilege, separate permission scopes", () => {
  assert.match(plugin, /alias = "locationCoarse", strings = \{ Manifest\.permission\.ACCESS_COARSE_LOCATION \}/);
  assert.match(plugin, /alias = "locationFine", strings = \{ Manifest\.permission\.ACCESS_FINE_LOCATION \}/);
  assert.match(plugin, /alias = "bleScan", strings = \{ Manifest\.permission\.BLUETOOTH_SCAN \}/);
  assert.doesNotMatch(plugin, /ACCESS_BACKGROUND_LOCATION/);
  assert.doesNotMatch(manifestBuilder, /android\.permission\.READ_PHONE_STATE/);
});

test("native operations remain explicit, short-lived and stop on background lifecycle", () => {
  for (const method of [
    "getCurrentLocation", "sampleSensor", "testTorch", "testVibration",
    "scanBluetoothLe", "startNfcScan", "authenticateBiometric", "openAppSettings"
  ]) assert.match(plugin, new RegExp("public void " + method + "\\(PluginCall call\\)"));
  assert.match(plugin, /postDelayed\(activeLocationTimeout, 15000\)/);
  assert.match(plugin, /postDelayed\(activeBleTimeout, 8000\)/);
  assert.match(plugin, /postDelayed\(activeTorchTimeout, 1800\)/);
  assert.match(plugin, /protected void handleOnPause\(\)/);
  assert.match(plugin, /finishLocation\(null, "Location request stopped/);
  assert.match(plugin, /finishBleScan\("app-paused"\)/);
  assert.match(plugin, /stopTorch\("app-paused"\)/);
  assert.match(plugin, /session\.fail\("Sensor sample stopped/);
});

test("native adapter does not expose protected identifiers or capture payloads", () => {
  for (const restricted of [
    "getImei(", "getMeid(", "getSubscriberId(", "getSimSerialNumber(",
    "getAddress(", "getScanResults(", "ACCESS_BACKGROUND_LOCATION"
  ]) assert.equal(plugin.includes(restricted), false, "unexpected restricted access: " + restricted);
  assert.match(plugin, /tagIdentifierOmitted/);
  assert.match(plugin, /payloadNotRead/);
  assert.match(plugin, /ssidExposed", false/);
  assert.match(plugin, /rawBiometricDataAvailable", false/);
  assert.match(plugin, /biometricDataReturned", false/);
});

test("native UI calls permissions/actions only from user-triggered cards", () => {
  for (const method of [
    "getCurrentLocation", "sampleSensor", "testTorch", "testVibration",
    "scanBluetoothLe", "startNfcScan", "stopNfcScan", "authenticateBiometric"
  ]) assert.ok(hub.includes("nativeBridge." + method + "("), "missing Hub call: " + method);
  assert.match(hub, /addNativeActionCard\(/);
});
