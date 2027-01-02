# EquaAI mobile avatar model

The mobile 3D scene uses the **European Woman Head** static GLB model from Mint:
- Model page: https://mint.gg/free-3d-models/european-woman-head
- Direct model asset: https://cdn.mint.gg/owned-artifacts/56fa83c6f9849ca67efe540f9ac89dec9a8ac9fde589f8d81147391ab542136f
- License: CC0 1.0 Universal, as stated on the model page.
- Published model facts: 19,850 triangles, 1 mesh, 1 material, 3 embedded textures, approximately 1.7 MB.

The model is a static mesh: it has no skeleton, facial blendshapes, eye rig, or animation clips. EquaAI animates the bust/camera orientation and subtle idle movement; it does not claim phoneme-accurate lip sync or independently animated eyes. Those features require a separately licensed rigged facial model and will be added only after that asset is validated.

Three.js and GLTFLoader are loaded from jsDelivr at version 0.160.0. The GLB is fetched from Mint's CDN at runtime; this means the first avatar load requires internet access. Chat remains usable if the model or WebGL fails.
