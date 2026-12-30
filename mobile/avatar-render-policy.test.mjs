import test from "node:test";
import assert from "node:assert/strict";
import {
  AVATAR_MAX_FPS,
  getAvatarPixelRatio,
  shouldRenderAvatarFrame
} from "./avatar-render-policy.mjs";

test("avatar rendering is capped at a conservative frame rate", () => {
  assert.equal(AVATAR_MAX_FPS, 30);
});

test("pixel ratio is bounded for mobile and high-density displays", () => {
  assert.equal(getAvatarPixelRatio(3), 1.25);
  assert.equal(getAvatarPixelRatio(2, true), 1);
  assert.equal(getAvatarPixelRatio(0), 1);
  assert.equal(getAvatarPixelRatio(Number.NaN), 1);
});

test("frame pacing renders immediately and then respects the interval", () => {
  const interval = 1000 / 30;
  assert.equal(shouldRenderAvatarFrame(0, Number.NEGATIVE_INFINITY, interval), true);
  assert.equal(shouldRenderAvatarFrame(20, 0, interval), false);
  assert.equal(shouldRenderAvatarFrame(34, 0, interval), true);
});

test("frame pacing rejects invalid timestamps and intervals", () => {
  assert.equal(shouldRenderAvatarFrame(Number.NaN, 0), false);
  assert.equal(shouldRenderAvatarFrame(10, 0, 0), false);
  assert.equal(shouldRenderAvatarFrame(10, 0, Number.NaN), false);
});
