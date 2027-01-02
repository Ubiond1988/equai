import test from "node:test";
import assert from "node:assert/strict";
import {
  AVATAR_MAX_FPS,
  getAvatarPixelRatio,
  getAvatarQualityProfile,
  shouldRenderAvatarFrame
} from "./avatar-render-policy.mjs";

test("avatar rendering has a bounded maximum frame rate", () => {
  assert.equal(AVATAR_MAX_FPS, 60);
});

test("low-resource and data-saving devices receive the low profile", () => {
  assert.equal(getAvatarQualityProfile({ deviceMemory: 4 }).level, "low");
  assert.equal(getAvatarQualityProfile({ hardwareConcurrency: 4 }).level, "low");
  assert.equal(getAvatarQualityProfile({ saveData: true }).level, "low");
  assert.equal(getAvatarQualityProfile({ saveData: true }).maxFps, 20);
});

test("high profile requires both memory and CPU headroom", () => {
  const high = getAvatarQualityProfile({ deviceMemory: 8, hardwareConcurrency: 8 });
  assert.equal(high.level, "high");
  assert.equal(high.maxFps, 60);
  assert.equal(high.maxPixelRatio, 1.5);
  assert.equal(getAvatarQualityProfile({ deviceMemory: 8 }).level, "balanced");
});

test("unknown and middle-range devices receive a balanced profile", () => {
  assert.equal(getAvatarQualityProfile().level, "balanced");
  assert.equal(getAvatarQualityProfile({ deviceMemory: 6, hardwareConcurrency: 6 }).maxFps, 30);
});

test("pixel ratio is bounded by the selected profile", () => {
  assert.equal(getAvatarPixelRatio(3, 1.5), 1.5);
  assert.equal(getAvatarPixelRatio(3, 1.25), 1.25);
  assert.equal(getAvatarPixelRatio(2, 1), 1);
  assert.equal(getAvatarPixelRatio(0, 1.25), 1);
  assert.equal(getAvatarPixelRatio(Number.NaN, 1.25), 1);
});

test("frame pacing renders immediately and then respects the interval", () => {
  const interval = 1000 / 30;
  assert.equal(shouldRenderAvatarFrame(0, Number.NEGATIVE_INFINITY, interval), true);
  assert.equal(shouldRenderAvatarFrame(20, 0, interval), false);
  assert.equal(shouldRenderAvatarFrame(34, 0, interval), true);
  assert.equal(shouldRenderAvatarFrame(16.7, 0, 1000 / 60), true);
});

test("frame pacing rejects invalid timestamps and intervals", () => {
  assert.equal(shouldRenderAvatarFrame(Number.NaN, 0), false);
  assert.equal(shouldRenderAvatarFrame(10, 0, 0), false);
  assert.equal(shouldRenderAvatarFrame(10, 0, Number.NaN), false);
});
