# GEMINI-HYDROGEN.md — Agent Execution Prompt & PR Handoff

## 1. Agent Role & Context
You are implementing the visual fidelity, 2D Radiance Cascades global illumination, and three-channel asset pipeline for a **PixiJS v8** 2D action game. Follow all architectural rules in `AGENTS.md` and `docs/visual-lighting-spec/`.

## 2. Step-by-Step Execution Protocol
1. **Inspect Existing Codebase:** Locate the main PixiJS `Application` setup, `app.ticker` loop, world container, and entity rendering classes.
2. **Execute Current Milestone Only:** Start with **PR 1** from `docs/visual-lighting-spec/00-OVERVIEW-AND-ROADMAP.md`. Do not jump ahead to Radiance Cascades shaders until `RenderLayers` and the Tier 1/2 three-channel visual proxies are verified at 60 FPS.
3. **Shader & Uniform Compliance:**
   - Ensure every `.frag` file uses `#version 300 es` and declares matching PixiJS v8 uniform blocks (`jfaUniforms`, `sdfUniforms`, `cascadeUniforms`, `compositeUniforms`, `bevelUniforms`) as specified in `02-RADIANCE-CASCADES-SHADERS.md` and `03-LIGHTING-PIPELINE-TS.md`.
   - Run offscreen JFA, SDF, and Radiance Cascade passes at half resolution (`resolutionScale: 0.5`) to preserve 60+ FPS.
4. **Asset Fallback Safety:** Ensure `SyncedAnimatedSprite.ts` falls back cleanly to a black-tinted occluder silhouette and `createVectorBevelFilter()` when an entity lacks `normal.json` or `emissive.json`.

## 3. Milestone Checklist
- [ ] **PR 1:** `RenderLayers` (`albedoContainer`, `normalContainer`, `emissiveOccluderContainer`), Tier 1/2 stylized vector upgrades, `MeshRope` trails, and `F1–F3` debug toggles.
- [ ] **PR 2:** `LightingPipeline.ts` half-res `RenderTexture` ping-pong targets, `jfaSeed.frag`, `jfaStep.frag`, `sdfGenerate.frag`, and `F4` SDF debug toggle.
- [ ] **PR 3:** `radianceCascade.frag` with `Yaazarai/GMShaders-Radiance-Cascades` bilinear fix, `lightComposite.frag`, `AdvancedBloomFilter` (`pixi-filters` v6.x), and `tweakpane`/`lil-gui` live controls.
- [ ] **PR 4:** `SyncedAnimatedSprite.ts` multi-atlas loader (`/assets/entities/<id>/`) and `vectorBevel.frag` procedural normal filter.
- [ ] **PR 5:** `pixi-viewport` camera shake/zoom, `ShockwaveFilter`/`MotionBlurFilter`/`RGBSplitFilter`, lit `pixi-particle-system` emitters, `ZzFX` audio, and `LDtk` level loader.
