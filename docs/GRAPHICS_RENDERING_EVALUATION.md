# EquaAI Graphics Stack — NVIDIA Streamline and free alternatives

Review date: 2026-12-30.
Status: technical evaluation and recommendation. Documentation only; no graphics runtime or SDK is added by this change.

## 1. Executive recommendation

Do not integrate NVIDIA Streamline into the current EquaAI PWA or avatar. Keep Three.js as the current 3D runtime, improve its adaptive quality/performance controls, and use Blender for creating optimized 3D assets. Add PixiJS only if EquaAI needs rich 2D canvas effects. Evaluate Babylon.js only if the product grows into a more advanced 3D application. Keep ComfyUI as an optional desktop/compute-node tool for visual asset generation, not a dependency of the phone app.

Streamline is worth retaining as a future research option for a separate, native Windows 3D/game-style client with a real Direct3D/Vulkan rendering pipeline and supported GPU vendor features. It is not a generic graphics accelerator, a web UI library, an image generator, or a way to make a Three.js PWA automatically run faster.

## 2. What NVIDIA Streamline actually does

Official repository: https://github.com/NVIDIA-RTX/Streamline

The repository README identifies Streamline 2.14.16 at the time of this review. NVIDIA describes it as a plugin/integration framework for bringing hardware-vendor graphics features into native applications and games through one integration.

Typical purposes:
- integrate supported super-resolution features into a native renderer;
- connect supported frame-generation features;
- integrate NVIDIA Reflex for latency measurement/optimization;
- integrate NVIDIA Real-Time Denoisers for appropriate ray-traced rendering paths;
- allow a game/application renderer to supply resources such as depth and motion vectors and schedule the selected plugin in its render pipeline.

It is not a replacement for a renderer such as Three.js, Babylon.js or Godot. It expects an application that owns a native rendering pipeline and can provide the required graphics buffers and synchronization.

### Platform and hardware fit

The Streamline repository describes a Windows build environment, a GPU supporting DirectX 11 and Vulkan 1.2 or higher, and Windows development dependencies. NVIDIA's developer getting-started page lists a Windows 10 20H1-or-newer requirement and DirectX 11/12 for the plugin configuration shown there; its page and repository README should be checked against the exact release and plugin before implementation.

Important compatibility boundaries:
- Streamline's core may be cross-vendor, but each plugin has its own hardware and feature compatibility.
- DLSS features are NVIDIA-GPU dependent. Streamline does not create DLSS capability on an Intel, AMD or mobile GPU.
- The PWA uses browser rendering APIs (the current avatar uses Three.js WebGL). Streamline does not plug into that browser canvas/WebGL renderer.
- The current Windows starter client is Python/Tkinter, not a Direct3D game engine. Integrating Streamline would require a substantial native rendering application or an independently maintained native 3D module.
- A phone browser cannot load the Windows Streamline SDK DLLs.

### Licensing caution

Do not equate “public GitHub repository” or NVIDIA's use of the term “open-sourced” with a blanket permissive licence for every SDK plugin.

The Streamline root repository listing reviewed here did not expose a single top-level LICENSE file. Its README says the DLSS-G plugin is distributed as prebuilt DLLs only and that SDK binaries have to be downloaded from releases. The repository includes an NVIDIA RTX SDK license for the NGX/RTX SDK components. That license permits certain forms of application distribution in object-code form, but includes restrictions such as no standalone redistribution/sublicensing and a restriction against using the SDK in a way that would cause it to become subject to an open-source licence. It also limits the DLSS/NGX SDK use case to systems with NVIDIA GPUs in the supplement.

EquaAI is distributed under AGPL-3.0-only. Combining proprietary SDK binaries or components with an AGPL application can create distribution/licensing questions. Do not add Streamline/DLSS/NGX binaries to the EquaAI AGPL app without a component-by-component licence review and written legal clearance. This is an additional reason not to choose it for the present roadmap.

## 3. EquaAI graphics baseline inspected

Current main branch includes:
- mobile/index.html: imports Three.js from a CDN import map pinned to three@0.160.0.
- mobile/avatar-3d.js: creates a Three.js WebGLRenderer, a camera, lights and a procedural avatar made from sphere geometries.
- The avatar renderer already requests powerPreference: low-power and caps device pixel ratio at 1.5.
- The PWA uses normal HTML/CSS for its core controls and chat; the 3D canvas is an optional presentation layer with a fallback.
- The repository also has a lightweight Python/Tkinter desktop starter rather than a native 3D renderer.

Therefore, the highest-value work is to improve the existing renderer and asset pipeline, not replace the entire UI stack.

## 4. Free and open-source candidates

| Project | Licence / cost | Best fit in EquaAI | Assessment |
|---|---|---|---|
| Three.js | MIT; free | Current PWA avatar, 3D scenes, WebGL and WebGPU renderer paths | Recommended to keep. Already integrated and is a lightweight, direct fit for the current browser architecture. |
| Blender | GPL-3.0; free | Model authoring, rigging, skinning, animation, lighting and export | Recommended asset-creation tool. Use it to author assets, not as a runtime dependency. Export optimized glTF/GLB for the web. |
| PixiJS | MIT; free | 2D particle effects, animated backgrounds, visual network map, canvas UI effects | Optional. Consider only if CSS/SVG/Canvas become insufficient. It does not replace Three.js for a 3D avatar. |
| Babylon.js | Apache-2.0; free | More advanced 3D scene, PBR materials, animation, viewer/editor and WebGPU | Strong alternative for a future larger 3D module. Do not add alongside Three.js without a concrete feature, as it adds bundle size and duplicate rendering concepts. |
| Godot | MIT engine; free | Separate native/web interactive experience or training/simulation module | Good for a standalone 2D/3D experience. It is a game engine, not a small drop-in graphics library for the existing PWA. |
| Krita | GPL-3.0; free | Hand-painted UI assets, textures, illustration and avatar artwork | Recommended optional contributor tool for raster artwork. |
| Inkscape | GPL; free | SVG icons, diagrams, logos and vector illustrations | Recommended optional contributor tool for vector assets. |
| ComfyUI | GPL-3.0; free software | Local or volunteer-node workflows for generating images, textures and other media | Optional desktop/server visual-production tool. Model weights and nodes have their own licences and hardware requirements; review each separately. Do not ship it inside the PWA. |

Official repositories and licences:
- Three.js: https://github.com/mrdoob/three.js
- PixiJS: https://github.com/pixijs/pixijs
- Babylon.js: https://github.com/BabylonJS/Babylon.js
- Godot: https://github.com/godotengine/godot
- Blender: https://github.com/blender/blender
- Krita: https://github.com/KDE/krita
- Inkscape: https://gitlab.com/inkscape/inkscape
- ComfyUI: https://github.com/Comfy-Org/ComfyUI

Blender's glTF 2.0 exporter supports GLB/glTF assets for web and native applications. The format is suitable for meshes, materials, textures, cameras, lights and animation. Asset licences must still be recorded independently of the Blender software licence.

## 5. Recommended graphics architecture

### Runtime layer

Keep the current division:
- HTML/CSS/SVG for application UI, controls, typography, accessibility and responsive layout.
- Three.js for the optional 3D assistant/avatar and any small 3D scenes.
- Canvas/WebGL effects only where they materially improve the experience.
- Static image/SVG fallback when WebGL is unavailable, the device is under resource pressure or the user requests reduced motion.

Do not turn every settings panel, button or chat interaction into a 3D object. The AI interface must remain fast, readable and accessible.

### Asset production layer

Use Blender to:
1. create or refine the EquaAI avatar and optional props;
2. rig and animate the model;
3. export glTF/GLB;
4. optimize geometry, materials and texture sizes for mobile;
5. test the exported model on a low-end browser/device and desktop before inclusion.

Use Krita for painted textures and Inkscape for icons, SVG illustrations and diagrams. Store attribution and licence metadata alongside every third-party asset. Never assume a model or texture is reusable merely because it can be downloaded for free.

### Optional visual-generation layer

Use ComfyUI only as an optional local desktop/server/volunteer-node workflow when hardware is adequate:
- run it outside the PWA, behind loopback or a trusted private network;
- let the user select each generation and destination;
- keep model weights optional and show storage/VRAM requirements;
- check the licence of each checkpoint, LoRA, custom node and generated asset usage terms;
- never upload private user media to a third-party node without a separate consent.

Do not route the user's current low-memory Intel-integrated desktop into a heavy diffusion workload by default. Allow an appropriately equipped, opted-in workstation to provide this capability later.

## 6. Performance profile and adaptive graphics

Connect the renderer to the EquaAI adaptive device capability profile.

At runtime, measure only the minimum non-identifying data needed to select quality:
- WebGL/WebGPU availability and renderer initialization success;
- canvas dimensions, device pixel ratio and frame-time budget;
- visibility/foreground state and reduced-motion preference;
- coarse memory/battery/power signals when the platform exposes them;
- recent dropped-frame or long-frame ratio.

Do not use detailed GPU strings or stable hardware fingerprints for tracking.

Suggested quality levels:

| Level | Rendering policy | Target use |
|---|---|---|
| Minimal | Static SVG/image avatar, no continuous animation | unsupported GPU, very low-power mode, user preference |
| Low | Lightweight Three.js scene, limited pixel ratio, fewer lights/particles, lower animation rate | entry-level phones and modest PCs |
| Balanced | Current Three.js avatar with optimized geometry and controlled animation | default mobile and desktop |
| High | Higher-resolution textures, extra lighting/effects and optional WebGPU path after feature tests | capable desktop or high-performance device |

Quality must be user-overridable. If frame time worsens, reduce pixel ratio/effects and lower animation frequency before increasing CPU/GPU usage. Pause the animation loop when the page is hidden or the canvas is not visible; respect reduced motion. Dispose GPU resources when the scene is removed. Do not assume WebGPU support based only on the browser name; feature-detect and retain WebGL/static fallbacks.

## 7. Specific performance tasks for the current avatar

The current avatar module runs a continuous animation frame loop even when the page may be hidden. A low-risk first optimization should:
- pause rendering on document.visibilityState === hidden and resume on visibility;
- stop or reduce idle animation when prefers-reduced-motion is active;
- use a bounded render rate when the avatar is not being interacted with;
- retain the current pixel-ratio cap and add a lower tier for smaller/low-power screens;
- avoid recreating materials/geometries in the render loop;
- measure with browser performance tools on the POCO and both desktop profiles;
- keep the existing fallback avatar so a graphics error never makes the app unusable.

These are proposed changes, not claims that they have been implemented in this document.

## 8. Hardware implications for the currently used test devices

- The POCO X6 Pro uses a MediaTek Dimensity 8300-Ultra with Mali-G615 GPU, according to Xiaomi's official specifications. It can benefit from browser-native WebGL/WebGPU paths when supported by Android/browser, but it does not have an NVIDIA GPU for DLSS.
- The main Windows PC previously described for testing uses Intel UHD integrated graphics and 8 GB RAM. That is not an NVIDIA RTX platform for DLSS, and heavy local image-generation workloads are not a sensible default.
- The older secondary PC with AMD Radeon HD graphics is not a target for modern Streamline/DLSS integration without confirming its exact API/driver capability. Prefer the low-quality WebGL/static fallback.

The actual PWA browser GPU features must be detected on each device. These hardware facts do not substitute for on-device performance measurements.

## 9. Integration sequence

1. Keep Three.js. Do not add Streamline, Babylon.js or PixiJS to the production bundle at this stage.
2. Make Three.js self-hosted and reproducible. Replace the runtime CDN import with a pinned build/package managed by the repository's build pipeline when practical. Keep version and licence notice.
3. Optimize existing avatar. Add visibility pause, reduced-motion behavior, adaptive render quality, and measurements.
4. Build a Blender-to-GLB asset pipeline. Start with one optimized avatar model and compare visual quality, file size, load time and mobile frame time against the procedural avatar.
5. Evaluate PixiJS only for a separate 2D visual module such as the network topology/peer activity map, if CSS/SVG is inadequate.
6. Evaluate Babylon.js only if the 3D scope grows to a large scene editor, simulation, richer materials or multiple 3D interactive objects.
7. Evaluate ComfyUI as an optional desktop creator connector after the local hardware/volunteer compute layer and model licence controls are ready.
8. Revisit Streamline only for a native Windows renderer with a supported API, suitable GPU, concrete measured benefit and component-by-component licence approval.

## 10. Acceptance tests

- PWA remains usable with WebGL disabled or unavailable.
- Reduced-motion preference stops nonessential continuous animation.
- Hidden tabs stop avatar rendering work and resume correctly.
- Low-quality mode lowers pixel ratio/effects without breaking layout or input.
- No large 3D asset blocks the first chat interaction.
- GLB model size, initial load and frame-time targets are measured on POCO X6 Pro and modest Windows hardware.
- Graphics dependencies are pinned and their licences included in the repository notices.
- No Streamline/DLSS proprietary binary is added to the AGPL distribution without legal approval.
- ComfyUI, model weights and custom nodes are optional; model/asset licences are recorded separately.
- A static accessible fallback is always available.

## 11. Official references checked

- NVIDIA Streamline repository and README: https://github.com/NVIDIA-RTX/Streamline
- NVIDIA Streamline developer page and integration overview: https://developer.nvidia.com/rtx/streamline/
- Streamline programming guide: https://github.com/NVIDIA-RTX/Streamline/blob/main/docs/ProgrammingGuide.md
- NVIDIA RTX SDK licence included in Streamline: https://github.com/NVIDIA-RTX/Streamline/blob/main/external/ngx-sdk/license.txt
- Three.js README and MIT licence: https://github.com/mrdoob/three.js
- Babylon.js repository and Apache-2.0 licence: https://github.com/BabylonJS/Babylon.js
- Babylon.js WebGPU documentation: https://doc.babylonjs.com/setup/support/webGPU
- PixiJS README and MIT licence: https://github.com/pixijs/pixijs
- Blender and GPL-3.0 licence: https://github.com/blender/blender
- Blender glTF export documentation: https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/docs/blender_docs/scene_gltf2.rst
- Godot MIT licence: https://godotengine.org/license/
- Krita GPL-3.0 licence: https://krita.org/en/about/license/
- ComfyUI GPL-3.0 repository: https://github.com/Comfy-Org/ComfyUI
- POCO X6 Pro GPU specifications: https://www.mi.com/it/product/poco-x6-pro/specs/

## 12. Scope note

This is a technical evaluation and phased recommendation only. It adds no renderer, SDK, plugin, model, asset, permission or third-party network call. No real-device graphics benchmark is claimed. Implementation should be proposed in a separate focused PR after the architecture is reviewed.
