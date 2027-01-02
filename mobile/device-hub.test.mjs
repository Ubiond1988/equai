import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  detectDeviceApis,
  getDeviceProfile,
  getMediaTools,
  getSensorCatalog,
  isSafeExternalUrl
} from "./device-hub.mjs";

test("detects available browser hardware APIs without requesting permissions", () => {
  const nav = {
    geolocation: { getCurrentPosition() {} },
    mediaDevices: { getUserMedia() {}, getDisplayMedia() {} },
    bluetooth: { requestDevice() {} },
    nfc: undefined,
    hardwareConcurrency: 8,
    deviceMemory: 6,
    vibrate() {},
    share() {},
    storage: { estimate() {} },
    wakeLock: { request() {} },
    clipboard: { writeText() {} },
    permissions: { query() {} },
    gpu: { requestAdapter() {} },
    ml: {},
    maxTouchPoints: 5
  };
  const win = {
    DeviceMotionEvent: function DeviceMotionEvent() {},
    Magnetometer: function Magnetometer() {},
    AmbientLightSensor: undefined,
    PressureSensor: function PressureSensor() {},
    NDEFReader: undefined,
    Notification: function Notification() {},
    speechSynthesis: {},
    SpeechSynthesisUtterance: function SpeechSynthesisUtterance() {},
    BarcodeDetector: function BarcodeDetector() {},
    WebGLRenderingContext: function WebGLRenderingContext() {},
    MediaStreamTrack: { prototype: { getCapabilities() {}, applyConstraints() {} } },
    HTMLMediaElement: { prototype: { setSinkId() {} } },
    screen: { width: 1080, height: 2400, orientation: { type: "portrait-primary" } }
  };
  const result = detectDeviceApis(nav, win);
  assert.equal(result.location, true);
  assert.equal(result.camera, true);
  assert.equal(result.bluetooth, true);
  assert.equal(result.accelerometer, true);
  assert.equal(result.gyroscope, true);
  assert.equal(result.magnetometer, true);
  assert.equal(result.ambientLight, false);
  assert.equal(result.pressure, true);
  assert.equal(result.vibration, true);
  assert.equal(result.share, true);
  assert.equal(result.touch, true);
  assert.equal(result.nfc, false);
  assert.equal(result.screenCapture, true);
  assert.equal(result.screenInfo, true);
  assert.equal(result.gpu, true);
  assert.equal(result.webgpu, true);
  assert.equal(result.webnn, true);
  assert.equal(result.audioOutput, true);
  assert.equal(result.audioOutputSelection, true);
  assert.equal(result.barcode, true);
  assert.equal(result.wakeLock, true);
  assert.equal(result.orientation, true);
  assert.equal(result.clipboard, true);
  assert.equal(result.torchApi, true);
  assert.equal(result.permissions, true);
});

test("reports protected or unexposed hardware as unsupported instead of assuming it exists", () => {
  const result = detectDeviceApis({}, {});
  assert.equal(result.location, false);
  assert.equal(result.camera, false);
  assert.equal(result.magnetometer, false);
  assert.equal(result.proximity, false);
  assert.equal(result.depth, false);
  assert.equal(result.biometricPrompt, false);
  assert.equal(result.networkInfo, false);
  assert.equal(result.screenCapture, false);
  assert.equal(result.screenInfo, false);
  assert.equal(result.gpu, false);
  assert.equal(result.webgpu, false);
  assert.equal(result.webnn, false);
  assert.equal(result.audioOutput, false);
  assert.equal(result.barcode, false);
  assert.equal(result.wakeLock, false);
  assert.equal(result.orientation, false);
  assert.equal(result.clipboard, false);
});

test("device profile labels RAM as an estimate and avoids claiming an exact device model", () => {
  const profile = getDeviceProfile(
    { hardwareConcurrency: 8, deviceMemory: 4, maxTouchPoints: 5, connection: { effectiveType: "4g" } },
    { devicePixelRatio: 2 },
    { width: 1080, height: 2400 }
  );
  assert.equal(profile.find((x) => x.label === "CPU").value, "8 thread logici dichiarati");
  assert.match(profile.find((x) => x.label === "RAM").value, /stima browser/);
  assert.equal(profile.find((x) => x.label === "Schermo").value, "1080 × 2400 · DPR 2");
  assert.equal(profile.find((x) => x.label === "Rete").value, "4g");
  assert.equal(profile.find((x) => x.label === "Touch").value, "5 punti touch dichiarati");
  assert.equal(profile.some((x) => /modello|imei|seriale dispositivo/i.test(x.label)), false);
});

test("media links are HTTPS and reject executable or credential-bearing URLs", () => {
  assert.equal(isSafeExternalUrl("https://example.org/tool"), true);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalUrl("http://example.org"), false);
  assert.equal(isSafeExternalUrl("https://user:pass@example.org/"), false);
});

test("media catalogue contains the requested creator, voice and document tools", () => {
  const names = getMediaTools().map((item) => item.name);
  for (const expected of [
    "Gemini · Nano Banana", "Adobe Firefly", "Leonardo AI", "Canva",
    "Google Flow · Veo", "ElevenLabs", "OpenAI Whisper", "whisper.cpp",
    "NotebookLM", "YouTube"
  ]) assert.ok(names.includes(expected), expected);
  assert.ok(getMediaTools().every((item) => isSafeExternalUrl(item.url)));
});

test("sensor catalogue covers the requested phone sensor and connectivity families", () => {
  const ids = getSensorCatalog().map((item) => item.id);
  for (const expected of [
    "accelerometer", "gyroscope", "magnetometer", "proximity", "ambientLight",
    "pressure", "depth", "hall", "biometricPrompt", "gps", "bluetooth", "nfc",
    "wifi", "cellular", "uwb", "infrared", "satellite", "usb", "vibration",
    "orientation", "audioOutputSelection", "wakeLock", "clipboard", "share", "barcode"
  ]) assert.ok(ids.includes(expected), expected);
});


const mobileHtml = await readFile(new URL("./index.html", import.meta.url), "utf8");

test("Hub exposes visible preview and stop controls for active device access", () => {
  for (const id of [
    "deviceHubPreviewSlot",
    "deviceHubStopMedia",
    "deviceHubStopNfc",
    "deviceHubStopMotion",
    "deviceHubFeedback"
  ]) {
    assert.ok(mobileHtml.includes('id="' + id + '"'), "missing Hub control: " + id);
  }
  assert.ok(mobileHtml.includes('id="capabilityVideoPreview"'));
  assert.ok(mobileHtml.includes('id="nativeDevicePanel"'));
  assert.ok(mobileHtml.includes('id="nativeDeviceStatus"'));
  assert.ok(mobileHtml.includes('native-device.mjs?v=android-native-1'));
  assert.ok(mobileHtml.includes("device-hub.mjs?v=device-media-hub-4"));
  assert.ok(mobileHtml.includes("styles.css?v=device-media-hub-2"));
});
