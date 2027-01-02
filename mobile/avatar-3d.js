import * as THREE from "three";
import {
  getAvatarPixelRatio,
  getAvatarQualityProfile,
  shouldRenderAvatarFrame
} from "./avatar-render-policy.mjs";

(() => {
  "use strict";

  const canvas = document.getElementById("avatar3d");
  const stage = document.getElementById("avatarStage");
  const state = document.getElementById("avatarState");
  const fallbackImage = document.getElementById("avatarFallback");
  if (!canvas || !stage) return;

  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const quality = getAvatarQualityProfile({
    deviceMemory: navigator.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    saveData: Boolean(connection?.saveData)
  });

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: quality.antialias,
      powerPreference: "low-power"
    });
  } catch (_) {
    if (state) state.textContent = "Avatar interattivo semplificato: WebGL non disponibile.";
    return;
  }

  const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  let reducedMotion = motionQuery?.matches ?? false;
  renderer.setPixelRatio(getAvatarPixelRatio(window.devicePixelRatio || 1, reducedMotion ? 1 : quality.maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 5.2);
  scene.add(new THREE.HemisphereLight(0xeafff0, 0x18251d, 2.1));

  const key = new THREE.DirectionalLight(0xffe6d5, 3.1);
  key.position.set(-2.5, 3.5, 4.5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xb8d9ff, 1.4);
  fill.position.set(3, 0.5, 3);
  scene.add(fill);

  const rim = new THREE.PointLight(0x32ff86, 7, 9);
  rim.position.set(2, 1.4, -2);
  scene.add(rim);

  const avatar = new THREE.Group();
  scene.add(avatar);
  const fallbackHead = new THREE.Group();
  avatar.add(fallbackHead);

  const mat = (color, roughness = 0.7, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = mat(0xe7b99f, 0.72);
  const hair = mat(0x24150f, 0.48);
  const eyeWhite = mat(0xfaf5ef, 0.3);
  const iris = mat(0x4c8069, 0.35);
  const dark = mat(0x211914, 0.3);
  const lips = mat(0x9d4e58, 0.48);

  function sphere(parent, name, material, position, scale, segments = quality.sphereSegments) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, segments, Math.max(12, Math.floor(segments / 2))),
      material
    );
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }

  sphere(fallbackHead, "neck", skin, [0, -1.05, 0], [0.34, 0.58, 0.34]);
  sphere(fallbackHead, "shoulders", mat(0x173b29), [0, -1.55, -0.05], [1.0, 0.38, 0.48]);
  sphere(fallbackHead, "face", skin, [0, 0.02, 0], [0.77, 1.04, 0.58], quality.sphereSegments + 16);
  sphere(fallbackHead, "hair-cap", hair, [0, 0.58, -0.04], [0.8, 0.65, 0.61], quality.sphereSegments + 8);
  sphere(fallbackHead, "left-lock", hair, [-0.62, 0.12, 0.02], [0.2, 0.72, 0.35]);
  sphere(fallbackHead, "right-lock", hair, [0.62, 0.12, 0.02], [0.2, 0.72, 0.35]);

  const eyes = [];
  for (const x of [-0.29, 0.29]) {
    sphere(fallbackHead, "eye-white", eyeWhite, [x, 0.19, 0.505], [0.17, 0.105, 0.055]);
    sphere(fallbackHead, "iris", iris, [x, 0.19, 0.555], [0.065, 0.071, 0.025]);
    sphere(fallbackHead, "pupil", dark, [x, 0.19, 0.576], [0.029, 0.041, 0.014]);
    sphere(fallbackHead, "eye-glint", eyeWhite, [x - 0.018, 0.22, 0.59], [0.016, 0.018, 0.009]);
    const brow = sphere(fallbackHead, "brow", hair, [x, 0.37, 0.51], [0.19, 0.045, 0.045]);
    brow.rotation.z = x < 0 ? 0.12 : -0.12;
    const lid = sphere(fallbackHead, "blink-lid", skin, [x, 0.19, 0.61], [0.17, 0.004, 0.018]);
    eyes.push(lid);
  }

  sphere(fallbackHead, "nose", skin, [0, -0.02, 0.58], [0.095, 0.19, 0.09]);
  sphere(fallbackHead, "nose-tip", skin, [0, -0.13, 0.62], [0.11, 0.07, 0.07]);
  const mouth = sphere(fallbackHead, "mouth", lips, [0, -0.39, 0.535], [0.18, 0.035, 0.035]);
  sphere(fallbackHead, "lower-lip", lips, [0, -0.445, 0.53], [0.13, 0.025, 0.025]);

  // Keep the local image visible until the WebGL renderer has completed its first frame.
  const pointer = { x: 0, y: 0, down: false, startX: 0, startY: 0, moved: false };
  let reactionUntil = 0;
  let blinkUntil = 0;
  let lastBlink = 0;
  let lastRenderAt = Number.NEGATIVE_INFINITY;
  let slowFrameStreak = 0;
  let autoQualityReduced = false;
  let animationFrameId = 0;
  let isInViewport = true;
  let pagePaused = false;
  let contextLost = false;
  let disposed = false;

  let frameIntervalMs = 1000 / quality.maxFps;
  const canRender = () =>
    !disposed &&
    !contextLost &&
    !pagePaused &&
    document.visibilityState !== "hidden" &&
    isInViewport;

  function stopAnimation() {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
    }
  }

  function renderStatic() {
    if (!canRender()) return;
    avatar.rotation.set(0, 0, 0);
    avatar.position.y = 0;
    for (const lid of eyes) lid.scale.y = 0.004;
    mouth.scale.y = 0.035;
    mouth.scale.x = 0.18;
    renderer.render(scene, camera);
    if (fallbackImage) fallbackImage.hidden = true;
  }

  function scheduleAnimation() {
    if (!canRender() || reducedMotion || animationFrameId) return;
    animationFrameId = requestAnimationFrame(animate);
  }

  function updateRendering() {
    if (!canRender()) {
      stopAnimation();
      return;
    }
    if (reducedMotion) {
      stopAnimation();
      renderStatic();
      return;
    }
    scheduleAnimation();
  }

  function animate(now) {
    animationFrameId = 0;
    if (!canRender() || reducedMotion) return;

    if (shouldRenderAvatarFrame(now, lastRenderAt, frameIntervalMs)) {
      if (Number.isFinite(lastRenderAt) && now - lastRenderAt > frameIntervalMs * 1.4) {
        slowFrameStreak += 1;
      } else {
        slowFrameStreak = 0;
      }
      if (!autoQualityReduced && quality.level !== "low" && slowFrameStreak >= 6) {
        autoQualityReduced = true;
        frameIntervalMs = 1000 / 20;
        renderer.setPixelRatio(getAvatarPixelRatio(window.devicePixelRatio || 1, 1));
        if (state) state.textContent = "Qualità grafica ridotta automaticamente per mantenere la fluidità.";
      }
      lastRenderAt = now;
      const t = now / 1000;
      const targetY = pointer.x * 0.42 + Math.sin(t * 0.55) * 0.035;
      const targetX = -pointer.y * 0.18 + Math.sin(t * 0.8) * 0.012;

      avatar.rotation.y += (targetY - avatar.rotation.y) * 0.075;
      avatar.rotation.x += (targetX - avatar.rotation.x) * 0.075;
      avatar.position.y = Math.sin(t * 1.1) * 0.025;

      if (now - lastBlink > 3200 + Math.sin(t) * 700) {
        blinkUntil = now + 145;
        lastBlink = now;
      }

      const blink = now < blinkUntil ? 1 : 0;
      for (const lid of eyes) lid.scale.y = 0.004 + blink * 0.105;

      const smiling = now < reactionUntil;
      mouth.scale.y = smiling ? 0.065 : 0.035;
      mouth.scale.x = smiling ? 0.2 : 0.18;

      renderer.render(scene, camera);
      if (fallbackImage) fallbackImage.hidden = true;
    }

    scheduleAnimation();
  }

  stage.addEventListener("pointerdown", (event) => {
    pointer.down = true;
    pointer.startX = event.clientX;
    pointer.startY = event.clientY;
    pointer.moved = false;
    stage.setPointerCapture?.(event.pointerId);
  });

  stage.addEventListener("pointermove", (event) => {
    if (pointer.down &&
        Math.abs(event.clientX - pointer.startX) + Math.abs(event.clientY - pointer.startY) > 7) {
      pointer.moved = true;
    }
    const rect = stage.getBoundingClientRect();
    pointer.x = THREE.MathUtils.clamp(((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2, -1, 1);
    pointer.y = THREE.MathUtils.clamp(((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2, -1, 1);
  }, { passive: true });

  stage.addEventListener("pointerup", () => {
    if (pointer.down && !pointer.moved) {
      reactionUntil = performance.now() + 1300;
      if (state) state.textContent = "Ti ascolto. Puoi scrivermi o usare il microfono qui sotto.";
    }
    pointer.down = false;
  });

  stage.addEventListener("pointercancel", () => { pointer.down = false; });
  stage.addEventListener("pointerleave", () => {
    if (!pointer.down) {
      pointer.x = 0;
      pointer.y = 0;
    }
  });

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateRendering();
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
  } else {
    window.addEventListener("resize", resize, { passive: true });
  }

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== "undefined") {
    intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      isInViewport = entry.isIntersecting;
      updateRendering();
    }, { threshold: 0.01 });
    intersectionObserver.observe(stage);
  }

  function handleMotionPreferenceChange(event) {
    reducedMotion = event.matches;
    renderer.setPixelRatio(getAvatarPixelRatio(window.devicePixelRatio || 1, reducedMotion ? 1 : quality.maxPixelRatio));
    lastRenderAt = Number.NEGATIVE_INFINITY;
    resize();
  }

  if (motionQuery?.addEventListener) {
    motionQuery.addEventListener("change", handleMotionPreferenceChange);
  } else {
    motionQuery?.addListener?.(handleMotionPreferenceChange);
  }

  document.addEventListener("visibilitychange", updateRendering);
  window.addEventListener("pagehide", () => {
    pagePaused = true;
    updateRendering();
  });
  window.addEventListener("pageshow", () => {
    pagePaused = false;
    updateRendering();
  });

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    updateRendering();
    if (fallbackImage) fallbackImage.hidden = false;
    if (state) state.textContent = "Grafica 3D sospesa dal dispositivo. L'interfaccia resta disponibile.";
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopAnimation();
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();

    const geometries = new Set();
    const materials = new Set();
    scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (Array.isArray(object.material)) {
        object.material.forEach((material) => materials.add(material));
      } else if (object.material) {
        materials.add(object.material);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    renderer.dispose();
  }

  window.addEventListener("beforeunload", dispose, { once: true });
  resize();
  if (state) state.textContent = `Avatar pronto · qualità ${quality.level}. Tocca il volto o trascina per interagire.`;
  updateRendering();
})();
