import test from "node:test";
import assert from "node:assert/strict";
import {
  getMediaKind,
  safeMediaUrl,
  detectDeviceCapabilities
} from "./device-capabilities.mjs";

test("recognizes common image and video MIME types", () => {
  assert.equal(getMediaKind({ type: "image/png", name: "photo" }), "image");
  assert.equal(getMediaKind({ type: "video/mp4", name: "clip" }), "video");
});

test("recognizes media file extensions and URLs with query strings", () => {
  assert.equal(getMediaKind("https://cdn.example/photo.webp?width=800"), "image");
  assert.equal(getMediaKind("https://cdn.example/clip.MP4?download=1"), "video");
  assert.equal(getMediaKind("report.pdf"), "");
});

test("safe media links allow HTTP(S) but reject credentials and executable schemes", () => {
  assert.equal(safeMediaUrl("https://example.org/image.png"), "https://example.org/image.png");
  assert.equal(safeMediaUrl("javascript:alert(1)"), "");
  assert.equal(safeMediaUrl("https://user:pass@example.org/video.mp4"), "");
  assert.equal(safeMediaUrl("file:///etc/passwd"), "");
});

test("capability detection reports browser APIs without requesting them", () => {
  const nav = {
    geolocation: { getCurrentPosition() {} },
    mediaDevices: { getUserMedia() {}, getDisplayMedia() {} },
    bluetooth: { requestDevice() {} },
    usb: { requestDevice() {} },
    serial: { requestPort() {} },
    hid: { requestDevice() {} },
    requestMIDIAccess() {}
  };
  const win = {
    NDEFReader: function NDEFReader() {},
    DeviceMotionEvent: function DeviceMotionEvent() {},
    Notification: function Notification() {}
  };
  const capabilities = detectDeviceCapabilities(nav, win);
  assert.deepEqual(capabilities, {
    location: true, camera: true, bluetooth: true, nfc: true, motion: true,
    notifications: true, screen: true, usb: true, serial: true, hid: true, midi: true
  });
});

test("capability detection reports absent APIs as unavailable", () => {
  assert.deepEqual(detectDeviceCapabilities({}, {}), {
    location: false, camera: false, bluetooth: false, nfc: false, motion: false,
    notifications: false, screen: false, usb: false, serial: false, hid: false, midi: false
  });
});
