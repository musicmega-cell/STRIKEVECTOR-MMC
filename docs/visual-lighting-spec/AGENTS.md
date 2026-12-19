# AGENTS.md — PixiJS v8 Visual Fidelity, 2D Radiance Cascades & Asset Pipeline

## 1. Purpose & Execution Rules
This repository upgrades our **PixiJS v8** 2D action game to support a **Three-Channel Visual Architecture** (`Albedo`, `Normal`, `Emissive/Occluder`) and real-time **2D Radiance Cascades Global Illumination**.

- **Strict Engine Target:** PixiJS v8 (`WebGL2` / `WebGPU`). Do not use PixiJS v7 filter or display-object APIs.
- **Shader Standard:** GLSL ES 3.0 (`#version 300 es`, `in` / `out`, `out vec4 finalColor;`, `texture()`).
- **Decoupling Rule:** Never couple gameplay physics, hitboxes, or state machines to visual rendering components. All visual elements must attach to the three synchronized render containers (`albedoContainer`, `normalContainer`, `emissiveOccluderContainer`).
- **Incremental PR Rule:** Implement strictly one PR milestone at a time in sequential order (`PR 1` -> `PR 5`). Verify every exit gate before starting the next PR.

## 2. Specification Reading Order
Read the specification files inside `docs/visual-lighting-spec/` in the following order before writing code:
1. `docs/visual-lighting-spec/00-OVERVIEW-AND-ROADMAP.md` — Engine constraints and sequential PR 1–5 milestones.
2. `docs/visual-lighting-spec/01-ASSET-PIPELINE-AND-BLENDER.md` — Three-Channel Asset Contract, Tier 1–4 art evolution, `SyncedAnimatedSprite.ts`, and Blender exporter.
3. `docs/visual-lighting-spec/02-RADIANCE-CASCADES-SHADERS.md` — GLSL ES 3.0 shader suite (`jfaSeed`, `jfaStep`, `sdfGenerate`, `radianceCascade`, `lightComposite`, `vectorBevel`).
4. `docs/visual-lighting-spec/03-LIGHTING-PIPELINE-TS.md` — `LightingPipeline.ts` render-target controller and UBO bindings.

## 3. Target Directory Layout
- `src/rendering/LightingPipeline.ts`
- `src/rendering/SyncedAnimatedSprite.ts`
- `src/rendering/shaders/jfaSeed.frag`
- `src/rendering/shaders/jfaStep.frag`
- `src/rendering/shaders/sdfGenerate.frag`
- `src/rendering/shaders/radianceCascade.frag`
- `src/rendering/shaders/lightComposite.frag`
- `src/rendering/shaders/vectorBevel.frag`
- `tools/render_spritesheet_passes.py`
- `assets/entities/<entity_id>/{diffuse,normal,emissive}.json`

## 4. Verification & Debug Keys
- `F1`: View Albedo pass only
- `F2`: View Screen-Space Normal pass (`normalRT`)
- `F3`: View Emissive & Occluder pass (`emissiveOccluderRT`)
- `F4`: View Euclidean Signed Distance Field (`sdfRT`)
