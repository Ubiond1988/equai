import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

(() => {
  "use strict";
  const canvas = document.getElementById("avatar3d");
  const stage = document.getElementById("avatarStage");
  const state = document.getElementById("avatarState");
  if (!canvas || !stage) return;

  const fallback = (message) => {
    canvas.hidden = true;
    const note = document.createElement("p");
    note.className = "avatar-3d-fallback";
    note.textContent = message;
    stage.appendChild(note);
    if (state) state.textContent = "Avatar realistico non disponibile.";
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: true, powerPreference: "low-power",
      preserveDrawingBuffer: false
    });
  } catch (_) {
    fallback("WebGL non è disponibile su questo browser. Puoi continuare a usare la chat.");
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.02, 4.8);

  scene.add(new THREE.HemisphereLight(0xe5fff0, 0x15251b, 2.2));
  const key = new THREE.DirectionalLight(0xffe7d8, 3.0);
  key.position.set(-2.5, 3.5, 4.5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xb8d9ff, 1.35);
  fill.position.set(3, 0.5, 3); scene.add(fill);
  const rim = new THREE.PointLight(0x32ff86, 8, 9);
  rim.position.set(2, 1.4, -2); scene.add(rim);

  const avatar = new THREE.Group();
  scene.add(avatar);
  const pointer = { x: 0, y: 0 };
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  stage.addEventListener("pointermove", (event) => {
    const rect = stage.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    pointer.y = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
  }, { passive: true });
  stage.addEventListener("pointerleave", () => { pointer.x = 0; pointer.y = 0; });

  const resize = () => {
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();

  const MODEL_URL = "https://cdn.mint.gg/owned-artifacts/56fa83c6f9849ca67efe540f9ac89dec9a8ac9fde589f8d81147391ab542136f";
  if (state) state.textContent = "Sto preparando il volto 3D…";

  new GLTFLoader().load(
    MODEL_URL,
    (gltf) => {
      const model = gltf.scene;
      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = false;
          node.receiveShadow = false;
          if (node.material) {
            node.material.side = THREE.DoubleSide;
            node.material.needsUpdate = true;
          }
        }
      });
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const largest = Math.max(size.x, size.y, size.z);
      const scale = 2.45 / Math.max(largest, 0.001);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -center.y * scale - size.y * scale * 0.04, -center.z * scale);
      avatar.add(model);
      // Fit the complete head into the available viewport instead of assuming a fixed camera distance.
      const fittedHeight = Math.max(size.y * scale, size.x * scale * 0.82);
      const fovRadians = THREE.MathUtils.degToRad(camera.fov);
      camera.position.set(0, 0, (fittedHeight * 0.5) / Math.tan(fovRadians * 0.5) * 1.28);
      camera.lookAt(0, 0, 0);
      if (state) state.textContent = "Sono qui. Il volto 3D è pronto.";
    },
    undefined,
    () => fallback("Non riesco a caricare il modello 3D. Controlla la connessione e ricarica; la chat resta disponibile.")
  );

  const clock = new THREE.Clock();
  let last = 0;
  const animate = (timestamp) => {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();
    const delta = Math.min(0.05, (timestamp - (last || timestamp)) / 1000);
    last = timestamp;
    if (!reducedMotion) {
      avatar.rotation.y += ((pointer.x * 0.22 + Math.sin(elapsed * 0.35) * 0.035) - avatar.rotation.y) * Math.min(1, delta * 2.8);
      avatar.rotation.x += ((-pointer.y * 0.09) - avatar.rotation.x) * Math.min(1, delta * 2.8);
      avatar.position.y = Math.sin(elapsed * 0.9) * 0.018;
    }
    renderer.render(scene, camera);
  };
  requestAnimationFrame(animate);

  window.addEventListener("pagehide", () => {
    resizeObserver.disconnect();
    renderer.dispose();
  }, { once: true });
})();
