export const AVATAR_MAX_FPS = 30;

export function getAvatarPixelRatio(devicePixelRatio, prefersReducedMotion = false) {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const maximum = prefersReducedMotion ? 1 : 1.25;
  return Math.min(Math.max(ratio, 0.75), maximum);
}

export function shouldRenderAvatarFrame(now, lastRenderAt, intervalMs = 1000 / AVATAR_MAX_FPS) {
  if (!Number.isFinite(now) || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    return false;
  }
  if (!Number.isFinite(lastRenderAt)) return true;
  return now - lastRenderAt >= intervalMs;
}
