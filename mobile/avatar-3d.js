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
    if (state) state.textContent = "Avatar 3D non disponibile in questo browser.";
  };
  if (!window.THREE) {
    fallback("Il motore 3D non è raggiungibile. Controlla la connessione e ricarica la pagina.");
    return;
  }

  const THREE = window.THREE;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (_) {
    fallback("Questo dispositivo o browser non supporta WebGL. Puoi continuare a usare la chat.");
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.05, 7.2);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  scene.add(new THREE.HemisphereLight(0xc9ffe0, 0x172b20, 2.0));
  const key = new THREE.DirectionalLight(0xffe6d4, 2.5);
  key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.PointLight(0x38ff88, 16, 12);
  rim.position.set(3, 1, -2); scene.add(rim);
  const fill = new THREE.PointLight(0x75baff, 5, 10);
  fill.position.set(-4, -1, 4); scene.add(fill);

  const avatar = new THREE.Group();
  scene.add(avatar);
  const head = new THREE.Group();
  avatar.add(head);

  const skin = new THREE.MeshStandardMaterial({ color: 0xe7b99f, roughness: 0.68, metalness: 0.02 });
  const skinLight = new THREE.MeshStandardMaterial({ color: 0xf0c9b2, roughness: 0.62 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x201b25, roughness: 0.48, metalness: 0.08 });
  const hairGlow = new THREE.MeshStandardMaterial({ color: 0x344239, roughness: 0.4, metalness: 0.2 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f5ee, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x4c9a70, roughness: 0.25, metalness: 0.12, emissive: 0x123d25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17141a, roughness: 0.32 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xa84f61, roughness: 0.45 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x65ff9a, emissive: 0x1a9c4c, emissiveIntensity: 1.3, roughness: 0.3 });

  const sphere = (parent, material, pos, scale, width = 32, height = 24) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, width, height), material);
    mesh.position.set(...pos); mesh.scale.set(...scale); parent.add(mesh); return mesh;
  };

  // A fully three-dimensional, lightweight procedural face; no portrait image is used.
  sphere(head, hair, [0, 0.02, -0.22], [1.03, 1.31, 0.64], 36, 28);
  sphere(head, skin, [0, -0.02, 0.12], [0.83, 1.08, 0.72], 40, 32);
  sphere(head, hair, [0, 0.68, 0.02], [0.91, 0.63, 0.76], 36, 24);
  // Side locks frame the face.
  sphere(head, hair, [-0.73, 0.12, 0.13], [0.19, 0.78, 0.28]);
  sphere(head, hair, [0.73, 0.12, 0.13], [0.19, 0.78, 0.28]);
  // Neck and shoulders.
  sphere(avatar, skin, [0, -1.02, 0.02], [0.29, 0.55, 0.31]);
  const clothing = new THREE.MeshStandardMaterial({ color: 0x092b1b, roughness: 0.55, metalness: 0.25, emissive: 0x03170c });
  sphere(avatar, clothing, [0, -1.62, -0.03], [1.02, 0.58, 0.48], 36, 24);
  // Cheeks and ears.
  sphere(head, skinLight, [-0.61, -0.25, 0.56], [0.2, 0.25, 0.12]);
  sphere(head, skinLight, [0.61, -0.25, 0.56], [0.2, 0.25, 0.12]);
  sphere(head, skin, [-0.82, -0.08, 0.03], [0.16, 0.27, 0.14]);
  sphere(head, skin, [0.82, -0.08, 0.03], [0.16, 0.27, 0.14]);

  const eyes = [];
  const irises = [];
  for (const x of [-0.34, 0.34]) {
    const eye = new THREE.Group(); eye.position.set(x, 0.19, 0.69); head.add(eye);
    sphere(eye, white, [0, 0, 0], [0.235, 0.135, 0.105], 24, 16);
    const iris = sphere(eye, irisMat, [0, 0, 0.085], [0.078, 0.083, 0.035], 20, 16);
    sphere(eye, dark, [0, 0, 0.113], [0.036, 0.05, 0.018], 16, 12);
    sphere(eye, white, [-0.022, 0.026, 0.132], [0.018, 0.018, 0.01], 12, 8);
    sphere(eye, hair, [0, 0.16, -0.005], [0.25, 0.045, 0.06], 20, 12);
    eyes.push(eye); irises.push(iris);
  }

  // Nose bridge and tip.
  sphere(head, skinLight, [0, -0.015, 0.73], [0.105, 0.27, 0.12], 24, 20);
  sphere(head, skin, [0, -0.19, 0.79], [0.14, 0.095, 0.13], 24, 16);
  // Lips and a dark inner mouth that opens while speech synthesis is active.
  const mouth = new THREE.Group(); mouth.position.set(0, -0.49, 0.69); head.add(mouth);
  sphere(mouth, dark, [0, 0, 0], [0.19, 0.075, 0.045], 24, 16);
  const upperLip = sphere(mouth, lipMat, [0, 0.035, 0.025], [0.19, 0.045, 0.05], 24, 12);
  const lowerLip = sphere(mouth, lipMat, [0, -0.035, 0.025], [0.17, 0.035, 0.05], 24, 12);
  // Small Matrix-inspired ear accents.
  for (const x of [-0.86, 0.86]) sphere(head, glowMat, [x, -0.28, 0.09], [0.035, 0.07, 0.035], 12, 8);

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0, y: 0 };
  stage.addEventListener("pointermove", (event) => {
    const rect = stage.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  }, { passive: true });
  stage.addEventListener("pointerleave", () => { pointer.x = 0; pointer.y = 0; });

  let speaking = false;
  const panel = document.querySelector(".avatar-panel");
  const observer = panel ? new MutationObserver(() => {
    speaking = panel.classList.contains("is-speaking");
  }) : null;
  if (observer && panel) observer.observe(panel, { attributes: true, attributeFilter: ["class"] });

  let blink = 0;
  let blinkAt = 2.2;
  let last = 0;
  const clock = new THREE.Clock();
  const resize = () => {
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  const animate = (timestamp) => {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();
    const delta = Math.min(0.05, (timestamp - (last || timestamp)) / 1000);
    last = timestamp;
    if (!reducedMotion) {
      head.rotation.y += ((pointer.x * 0.23 + Math.sin(elapsed * 0.42) * 0.055) - head.rotation.y) * Math.min(1, delta * 3.2);
      head.rotation.x += ((-pointer.y * 0.12 + Math.sin(elapsed * 0.7) * 0.018) - head.rotation.x) * Math.min(1, delta * 3.2);
      avatar.position.y = Math.sin(elapsed * 1.15) * 0.045;
      avatar.rotation.y = Math.sin(elapsed * 0.28) * 0.035;
    }
    if (elapsed > blinkAt) {
      blink = 1;
      blinkAt = elapsed + 2.8 + Math.random() * 2.2;
    }
    if (blink > 0) {
      blink = Math.max(0, blink - delta * 8);
      const openness = Math.max(0.08, 1 - Math.sin(Math.min(1, blink) * Math.PI) * 0.92);
      eyes.forEach((eye) => { eye.scale.y = openness; });
    }
    const talking = speaking && !reducedMotion;
    const mouthOpen = talking ? 0.55 + Math.abs(Math.sin(elapsed * 11)) * 0.75 : 0.12;
    mouth.scale.y = mouthOpen;
    upperLip.position.y = 0.035 + (talking ? 0.015 : 0);
    lowerLip.position.y = -0.035 - (talking ? 0.018 : 0);
    irises.forEach((iris, i) => {
      iris.position.x = Math.max(-0.035, Math.min(0.035, pointer.x * 0.025));
      iris.position.y = Math.max(-0.018, Math.min(0.018, -pointer.y * 0.018));
    });
    renderer.render(scene, camera);
  };
  requestAnimationFrame(animate);
  window.addEventListener("pagehide", () => {
    if (observer) observer.disconnect();
    renderer.dispose();
  }, { once: true });
})();
