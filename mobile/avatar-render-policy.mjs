export const AVATAR_MAX_FPS = 60;

export function getAvatarQualityProfile({
  deviceMemory,
  hardwareConcurrency,
  saveData = false
} = {}) {
  const memory = Number.isFinite(deviceMemory) && deviceMemory > 0 ? deviceMemory : null;
  const cores = Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0
    ? hardwareConcurrency
    : null;

  const lowResourceSignal =
    saveData ||
    (memory !== null && memory <= 4) ||
    (cores !== null && cores <= 4);
  const highResourceSignal =
    !saveData &&
    memory !== null && memory >= 8 &&
    cores !== null && cores >= 8;

  if (lowResourceSignal) {
    return {
      level: "low",
      maxFps: 20,
      maxPixelRatio: 1,
      sphereSegments: 20,
      antialias: false
    };
  }

  if (highResourceSignal) {
    return {
      level: "high",
      maxFps: AVATAR_MAX_FPS,
      maxPixelRatio: 1.5,
      sphereSegments: 40,
      antialias: true
    };
  }

  return {
    level: "balanced",
    maxFps: 30,
    maxPixelRatio: 1.25,
    sphereSegments: 32,
    antialias: true
  };
}

export function getAvatarPixelRatio(devicePixelRatio, maxPixelRatio = 1.25) {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const maximum = Number.isFinite(maxPixelRatio)
    ? Math.min(Math.max(maxPixelRatio, 0.75), 1.5)
    : 1.25;
  return Math.min(Math.max(ratio, 0.75), maximum);
}

export function shouldRenderAvatarFrame(now, lastRenderAt, intervalMs = 1000 / 30) {
  if (!Number.isFinite(now) || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    return false;
  }
  if (!Number.isFinite(lastRenderAt)) return true;
  return now - lastRenderAt >= intervalMs * 0.9;
}
