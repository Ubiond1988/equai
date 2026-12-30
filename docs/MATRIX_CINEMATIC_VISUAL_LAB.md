# Matrix Cinematic Visual Lab

## Scope
Experimental full-interface restyle for EquaAI PWA. This branch is isolated from `main`.

## Visual direction
- Cinematic Matrix atmosphere: deep black/forest surfaces, emerald light, subtle grid and vignette.
- Stronger visual hierarchy, layered panels, restrained glass effects and clearer focus states.
- Preserve existing markup, element IDs, JavaScript behavior, consent boundaries and navigation.

## Performance and accessibility guardrails
- CSS-only atmosphere; no remote fonts, external image dependencies or new JavaScript runtime.
- Keep Three.js avatar rendering governed by the existing adaptive quality policy.
- Respect `prefers-reduced-motion`; preserve keyboard focus visibility and forced-colors behavior.
- Keep mobile one-screen layout and 44px minimum primary controls.
- Avoid blur-heavy effects on mobile chat surfaces.

## Photorealistic avatar follow-up
The current procedural Three.js face is a stylized geometric fallback, not a photorealistic character. This phase deliberately does not pretend otherwise. A true photorealistic avatar needs a properly licensed, optimized GLB/glTF character asset (or a locally generated equivalent), facial rig/blendshapes, and a lazy-loaded high/medium/low asset strategy. It must retain the existing fallback if WebGL or the asset fails.

## Validation checklist
- [ ] Existing mobile interaction and accessibility tests
- [ ] HTML/CSS validation and PWA shell cache verification
- [ ] Desktop Chromium/Firefox/WebKit smoke checks
- [ ] Android Chrome / POCO X6 Pro viewport and keyboard checks
- [ ] Reduced-motion and low-resource profile checks
- [ ] Visual approval before merging
