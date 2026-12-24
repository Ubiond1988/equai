import("three").then((THREE) => {
(() => {
  "use strict";
  const canvas = document.getElementById("avatar3d");
  const stage = document.getElementById("avatarStage");
  const state = document.getElementById("avatarState");
  const fallbackImage = document.getElementById("avatarFallback");
  if (!canvas || !stage) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (_) {
    canvas.hidden = true;
    if (fallbackImage) fallbackImage.hidden = false;
    if (state) state.textContent = "Avatar 3D non disponibile su questo dispositivo. La chat resta utilizzabile.";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 5.2);
  scene.add(new THREE.HemisphereLight(0xeafff0, 0x18251d, 2.1));
  const key = new THREE.DirectionalLight(0xffe6d5, 3.1);
  key.position.set(-2.5, 3.5, 4.5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xb8d9ff, 1.4);
  fill.position.set(3, 0.5, 3); scene.add(fill);
  const rim = new THREE.PointLight(0x32ff86, 7, 9);
  rim.position.set(2, 1.4, -2); scene.add(rim);

  const avatar = new THREE.Group();
  scene.add(avatar);
  const fallbackHead = new THREE.Group();
  avatar.add(fallbackHead);
  const mat = (color, roughness=0.7, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
  const skin = mat(0xe7b99f, .72), hair = mat(0x24150f, .48), eyeWhite = mat(0xfaf5ef, .3);
  const iris = mat(0x4c8069, .35), dark = mat(0x211914, .3), lips = mat(0x9d4e58, .48);
  function sphere(parent, name, colorMat, pos, scale, segments=32) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(16,segments/2)), colorMat);
    mesh.name=name; mesh.position.set(...pos); mesh.scale.set(...scale); parent.add(mesh); return mesh;
  }
  sphere(fallbackHead,"neck",skin,[0,-1.05,0],[.34,.58,.34]);
  sphere(fallbackHead,"shoulders",mat(0x173b29),[0,-1.55,-.05],[1.0,.38,.48]);
  sphere(fallbackHead,"face",skin,[0,.02,0],[.77,1.04,.58],48);
  sphere(fallbackHead,"hair-cap",hair,[0,.58,-.04],[.8,.65,.61],40);
  // Hairline and side locks frame the face while leaving eyes and mouth visible.
  sphere(fallbackHead,"left-lock",hair,[-.62,.12,.02],[.2,.72,.35]);
  sphere(fallbackHead,"right-lock",hair,[.62,.12,.02],[.2,.72,.35]);
  const eyes=[];
  for (const x of [-.29,.29]) {
    sphere(fallbackHead,"eye-white",eyeWhite,[x,.19,.505],[.17,.105,.055]);
    sphere(fallbackHead,"iris",iris,[x,.19,.555],[.065,.071,.025]);
    sphere(fallbackHead,"pupil",dark,[x,.19,.576],[.029,.041,.014]);
    sphere(fallbackHead,"eye-glint",eyeWhite,[x-.018,.22,.59],[.016,.018,.009]);
    const brow=sphere(fallbackHead,"brow",hair,[x,.37,.51],[.19,.045,.045]);
    brow.rotation.z=x<0?.12:-.12;
    const lid=sphere(fallbackHead,"blink-lid",skin,[x,.19,.61],[.17,.004,.018]);
    eyes.push(lid);
  }
  sphere(fallbackHead,"nose",skin,[0,-.02,.58],[.095,.19,.09]);
  sphere(fallbackHead,"nose-tip",skin,[0,-.13,.62],[.11,.07,.07]);
  const mouth=sphere(fallbackHead,"mouth",lips,[0,-.39,.535],[.18,.035,.035]);
  sphere(fallbackHead,"lower-lip",lips,[0,-.445,.53],[.13,.025,.025]);
  // The face is a guaranteed local fallback; a failed network model can never leave an empty stage.
  if (fallbackImage) fallbackImage.hidden = true;

  const pointer={x:0,y:0,down:false,startX:0,startY:0,moved:false};
  let reactionUntil=0, blinkUntil=0, lastBlink=0;
  const reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  stage.addEventListener("pointerdown",e=>{pointer.down=true;pointer.startX=e.clientX;pointer.startY=e.clientY;pointer.moved=false;stage.setPointerCapture?.(e.pointerId);});
  stage.addEventListener("pointermove",e=>{
    if(pointer.down && (Math.abs(e.clientX-pointer.startX)+Math.abs(e.clientY-pointer.startY)>7)) pointer.moved=true;
    const r=stage.getBoundingClientRect();
    pointer.x=THREE.MathUtils.clamp(((e.clientX-r.left)/Math.max(1,r.width)-.5)*2,-1,1);
    pointer.y=THREE.MathUtils.clamp(((e.clientY-r.top)/Math.max(1,r.height)-.5)*2,-1,1);
  },{passive:true});
  stage.addEventListener("pointerup",()=>{
    if(pointer.down&&!pointer.moved){reactionUntil=performance.now()+1300;if(state)state.textContent="Ti ascolto. Puoi scrivermi o usare il microfono qui sotto.";}
    pointer.down=false;
  });
  stage.addEventListener("pointercancel",()=>{pointer.down=false;});
  stage.addEventListener("pointerleave",()=>{if(!pointer.down){pointer.x=0;pointer.y=0;}});
  const resize=()=>{
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(stage);resize();
  if(state)state.textContent="Avatar pronto. Tocca il volto o trascina per interagire.";

  const clock=new THREE.Clock();
  function animate(now){
    requestAnimationFrame(animate);
    const t=clock.getElapsedTime();
    if(!reducedMotion){
      const targetY=pointer.x*.42+Math.sin(t*.55)*.035;
      const targetX=-pointer.y*.18+Math.sin(t*.8)*.012;
      avatar.rotation.y+=(targetY-avatar.rotation.y)*.075;
      avatar.rotation.x+=(targetX-avatar.rotation.x)*.075;
      avatar.position.y=Math.sin(t*1.1)*.025;
    }
    // Natural periodic blink plus a quick blink when the user taps the face.
    if(now-lastBlink>3200+Math.sin(t)*700){blinkUntil=now+145;lastBlink=now;}
    const blink=now<blinkUntil?1:0;
    for(const lid of eyes) lid.scale.y=.004+blink*.105;
    const smiling=now<reactionUntil;
    mouth.scale.y=smiling?.065:.035;
    mouth.scale.x=smiling?.2:.18;
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
  window.addEventListener("pagehide",()=>{observer.disconnect();renderer.dispose();},{once:true});
})();
}).catch(() => {
  const canvas = document.getElementById("avatar3d");
  const fallback = document.getElementById("avatarFallback");
  const state = document.getElementById("avatarState");
  if (canvas) canvas.hidden = true;
  if (fallback) fallback.hidden = false;
  if (state) state.textContent = "Avatar 3D non caricato: controlla la connessione. La chat resta disponibile.";
});
