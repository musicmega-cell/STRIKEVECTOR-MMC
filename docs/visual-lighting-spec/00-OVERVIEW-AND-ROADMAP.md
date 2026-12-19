# PixiJS v8 2D Action Game: Visual Fidelity & Lighting Roadmap

## 1. Engine & Shader Constraints
- **Target Engine:** PixiJS v8 (`WebGL2` / `WebGPU`).
- **Shader Standard:** GLSL ES 3.0 (`in` / `out`, `out vec4 finalColor;`, `texture()`) using PixiJS v8's `Filter` and `GlProgram.from()` APIs.
- **Core Architectural Rule:** Decouple **Gameplay Logic & Hitboxes** from **Visual Renderers (`VisualRig` / `RenderLayers`)**. Every entity renders across three synchronized layers (`albedo`, `normal`, `emissiveOccluder`) so art can evolve from procedural vectors to normal-mapped sprites or 3D-baked sheets without changing combat or shader code.

## 2. Document Map
- **`01-ASSET-PIPELINE-AND-BLENDER.md`**: Three-channel asset contract, Tier 1–4 visual progression, Blender 3-pass exporter (`render_spritesheet_passes.py`), and `SyncedAnimatedSprite.ts`.
- **`02-RADIANCE-CASCADES-SHADERS.md`**: Open-source shader references and all 6 GLSL ES 3.0 shaders (`jfaSeed`, `jfaStep`, `sdfGenerate`, `radianceCascade`, `lightComposite`, `vectorBevel`).
- **`03-LIGHTING-PIPELINE-TS.md`**: Complete `LightingPipeline.ts` TypeScript render-target controller and UBO alignment notes.

## 3. Sequential PR Milestones for Coding Agents

### PR 1: Three-Channel Visual Architecture & Procedural 2.5D Vector Upgrade
- **Goal:** Separate gameplay entities from rendering layers and upgrade vector/pixel visuals to Tier 1/2.
- **Tasks:**
  1. Create a `RenderLayers` manager containing `albedoContainer`, `normalContainer`, and `emissiveOccluderContainer`.
  2. Refactor player, enemies, projectiles, and arena walls to register visual proxies into all three containers.
  3. Upgrade vector art definitions to multi-layered filled shapes with rim strokes and HDR emissive cores (`RGB > 1.5` in `emissiveOccluderContainer`).
  4. Add PixiJS `MeshRope` trails for melee slashes and projectiles.
- **Exit Gate:** Game renders at 60 FPS with toggleable debug views (`F1` Albedo, `F2` Normal Buffer, `F3` Emissive/Occluder Buffer).

### PR 2: Offscreen `RenderTexture` Pipeline, JFA & SDF Passes
- **Goal:** Generate a real-time half-resolution Euclidean Signed Distance Field from dynamic walls and glowing entities.
- **Tasks:**
  1. Implement `LightingPipeline.ts` (`03-LIGHTING-PIPELINE-TS.md`) managing half-resolution `RenderTexture` ping-pong targets (`emissiveOccluderRT`, `jfaRT_A/B`, `sdfRT`) with automatic resize handling.
  2. Implement `jfaSeed.frag`, `jfaStep.frag`, and `sdfGenerate.frag` (`02-RADIANCE-CASCADES-SHADERS.md`).
- **Exit Gate:** Pressing `F4` displays a smooth, flicker-free real-time distance field reacting to moving characters and projectiles.

### PR 3: 2D Radiance Cascades Global Illumination & Bilinear Fix
- **Goal:** Implement ray-marched multi-cascade global illumination and composite it onto the main stage.
- **Tasks:**
  1. Implement `radianceCascade.frag` and cascade ping-pong buffers (`5–6` cascades at half resolution).
  2. Port the **Bilinear-Fix** probe interpolation from `Yaazarai/GMShaders-Radiance-Cascades` to eliminate light leaks around thin walls.
  3. Apply `lightComposite.frag` and `AdvancedBloomFilter` (`pixi-filters` v6.x) to the main world container.
  4. Expose live tuning sliders (`ambientStrength`, `cascadeCount`, `bloomThreshold`, `resolutionScale`) via `tweakpane` or `lil-gui` in dev mode.
- **Exit Gate:** Glowing slashes, explosions, and projectiles cast real-time colored bounce light and soft shadows across the arena at >= 60 FPS.

### PR 4: Normal-Mapped Sprite Atlas & 3D-Baked Asset Loader
- **Goal:** Enable drop-in high-DPI sprites and 3D-to-2D baked sprite sheets (Tier 3 & Tier 4) without touching shader or gameplay code.
- **Tasks:**
  1. Add `SyncedAnimatedSprite.ts` (`01-ASSET-PIPELINE-AND-BLENDER.md`) to load synchronized `diffuse`, `normal`, and `emissive` JSON atlases and route each frame into its respective `RenderLayers` container.
  2. Attach `vectorBevel.frag` (`02-RADIANCE-CASCADES-SHADERS.md`) as a fallback for legacy vector/pixel sprites lacking pre-baked normal maps.
  3. Standardize the asset drop-in convention (`/assets/entities/<id>/diffuse.json`, `normal.json`, `emissive.json`).
- **Exit Gate:** Swapping a placeholder vector entity for a normal-mapped or Blender-baked sprite sheet requires only adding its JSON atlas folder.

### PR 5: Combat Juice, Physics & Modular Feature Integrations
- **Goal:** Layer responsive game feel and content tooling onto the upgraded renderer.
- **Tasks:**
  1. Integrate `davidfig/pixi-viewport` for smooth camera tracking, finisher zoom-ins, and directional screen shake.
  2. Add `ShockwaveFilter`, `MotionBlurFilter`, and `RGBSplitFilter` (`pixi-filters` v6.x) triggered on heavy hits and dashes.
  3. Integrate `danielpokladek/pixi-particle-system` (configured to emit into both `albedoContainer` and `emissiveOccluderContainer` so sparks cast light).
  4. Integrate `KilledByAPixel/ZzFX` for pitched combo audio and `deepnight/ldtk` JSON loader for data-driven arena layouts.
- **Exit Gate:** Full combat loop features lit particle sparks, shockwaves, camera shake, procedural audio, and JSON-loaded levels.
