# Scalable Asset Pipeline & Blender 3-Pass Exporter

## 1. The Three-Channel Asset Contract
Every visual entity (player, enemy, projectile, arena wall, prop) exposes three synchronized render layers or texture maps so lighting and post-processing work identically regardless of how the art was created:
1. **Albedo / Diffuse Layer (`albedoRT`):** Base color, shading gradients, and silhouette details (no baked-in shadows).
2. **Normal / Surface Relief Layer (`normalRT`):** Tangent-space or screen-space normal map (`RGB` encoding `XYZ` surface tilt; neutral flat normal = `vec3(0.5, 0.5, 1.0)`).
3. **Emissive & Occluder Layer (`emissiveOccluderRT`):**
   - Solid walls/bodies write `RGB = vec3(0.0)`, `Alpha = 1.0` (blocks rays in Radiance Cascades).
   - Glowing weapons, energy cores, eyes, and slashes write `RGB > 1.0` (HDR emission), `Alpha = 1.0` (casts colored bounce light).

## 2. Four-Tier Visual Quality Progression
Upgrade assets incrementally without breaking the Three-Channel Asset Contract:

- **Tier 1: Layered Stylized 2.5D Vector Art (Immediate Upgrade)**
  - Replace single-stroke 1px wireframes with **multi-layered filled shapes**: base silhouette fill, inner shadow fill, crisp rim-light edge stroke (`1.5px–2px`), and dedicated emissive core shapes.
  - Apply `vectorBevel.frag` (`02-RADIANCE-CASCADES-SHADERS.md`) to vector silhouettes in `normalContainer` so flat limbs read as rounded 3D capsules under lighting.
  - Use PixiJS `MeshRope` with scrolling gradient textures for weapon arcs, dash ribbons, and energy trails.

- **Tier 2: Procedural PBR & Shader-Driven Materials**
  - Apply custom fragment shaders to vector/mesh surfaces for anisotropic brushed metal, energy plasma noise, subsurface glow, and Fresnel rim lighting.
  - Blend procedural micro-detail textures (grunge, panel lines, cloth weave) so close-up camera zooms stay sharp.

- **Tier 3: High-DPI 2D Painted / Vector-Exported Sprites + Normal Maps**
  - Export `2x–4x` resolution character parts or frame sequences from Inkscape, Affinity, Illustrator, or Krita.
  - Generate matching **Normal**, **Specular**, and **Ambient Occlusion** atlases via **`azagaya/laigter`**, **`Hugo-Dz/spritefusion-sprite-normals`**, or **`cpetry/NormalMap-Online`**.
  - Drive characters with skeletal rigging (**DragonBones** via `h1ve2/pixi-dragonbones-runtime` or **Spine**) for swappable normal-mapped limbs and weapons.

- **Tier 4: 3D-to-2D Dual/Triple-Pass Baked Sprite Sheets & Real-Time 3D Bosses**
  - Model characters, mechs, or arena structures in **Blender** (or convert `.glb` models via **`MangasMango/3d-to-2d-spritesheet`**, **`ManasMakde/SpriteSheetMaker`**, or **`ghreprimand/framemill`**).
  - Export synchronized `diffuse.json`, `normal.json`, and `emissive.json` sprite sheets via `tools/render_spritesheet_passes.py` and load them via `SyncedAnimatedSprite.ts`.
  - Optionally embed real-time `.glb` models for massive bosses using **`pixijs/3d`**.

---

## 3. `src/rendering/SyncedAnimatedSprite.ts` (PixiJS v8)

```typescript
import {
  AnimatedSprite,
  Assets,
  Container,
  Spritesheet,
} from 'pixi.js';

export interface RenderLayerTargets {
  albedoContainer: Container;
  normalContainer: Container;
  emissiveOccluderContainer: Container;
}

export interface SyncedAssetBundle {
  diffuse: Spritesheet;
  normal?: Spritesheet;
  emissive?: Spritesheet;
}

export class SyncedAnimatedSprite {
  public readonly albedoSprite: AnimatedSprite;
  public readonly normalSprite?: AnimatedSprite;
  public readonly emissiveSprite?: AnimatedSprite;

  private currentAnim = '';

  constructor(
    bundle: SyncedAssetBundle,
    initialAnimation: string,
    layers: RenderLayerTargets
  ) {
    const diffuseFrames = bundle.diffuse.animations[initialAnimation];
    if (!diffuseFrames || diffuseFrames.length === 0) {
      throw new Error(`Animation "${initialAnimation}" not found in diffuse spritesheet.`);
    }

    this.currentAnim = initialAnimation;

    this.albedoSprite = new AnimatedSprite(diffuseFrames);
    this.albedoSprite.anchor.set(0.5);
    layers.albedoContainer.addChild(this.albedoSprite);

    if (bundle.normal?.animations[initialAnimation]) {
      this.normalSprite = new AnimatedSprite(bundle.normal.animations[initialAnimation]);
      this.normalSprite.anchor.set(0.5);
      layers.normalContainer.addChild(this.normalSprite);
    }

    if (bundle.emissive?.animations[initialAnimation]) {
      this.emissiveSprite = new AnimatedSprite(bundle.emissive.animations[initialAnimation]);
      this.emissiveSprite.anchor.set(0.5);
      layers.emissiveOccluderContainer.addChild(this.emissiveSprite);
    } else {
      this.emissiveSprite = new AnimatedSprite(diffuseFrames);
      this.emissiveSprite.anchor.set(0.5);
      this.emissiveSprite.tint = 0x000000;
      layers.emissiveOccluderContainer.addChild(this.emissiveSprite);
    }

    this.albedoSprite.onFrameChange = (currentFrame: number) => {
      if (this.normalSprite && currentFrame < this.normalSprite.totalFrames) {
        this.normalSprite.gotoAndStop(currentFrame);
      }
      if (this.emissiveSprite && currentFrame < this.emissiveSprite.totalFrames) {
        this.emissiveSprite.gotoAndStop(currentFrame);
      }
    };
  }

  public static async loadBundle(basePath: string): Promise<SyncedAssetBundle> {
    const diffuse = await Assets.load<Spritesheet>(`${basePath}/diffuse.json`);

    let normal: Spritesheet | undefined;
    let emissive: Spritesheet | undefined;

    try {
      normal = await Assets.load<Spritesheet>(`${basePath}/normal.json`);
    } catch {
      normal = undefined;
    }

    try {
      emissive = await Assets.load<Spritesheet>(`${basePath}/emissive.json`);
    } catch {
      emissive = undefined;
    }

    return { diffuse, normal, emissive };
  }

  public syncTransform(
    x: number,
    y: number,
    rotation = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1
  ): void {
    this.albedoSprite.position.set(x, y);
    this.albedoSprite.rotation = rotation;
    this.albedoSprite.scale.set(scaleX, scaleY);
    this.albedoSprite.alpha = alpha;

    if (this.normalSprite) {
      this.normalSprite.position.set(x, y);
      this.normalSprite.rotation = rotation;
      this.normalSprite.scale.set(scaleX, scaleY);
      this.normalSprite.alpha = alpha;
    }

    if (this.emissiveSprite) {
      this.emissiveSprite.position.set(x, y);
      this.emissiveSprite.rotation = rotation;
      this.emissiveSprite.scale.set(scaleX, scaleY);
      this.emissiveSprite.alpha = alpha;
    }
  }

  public playAnimation(
    bundle: SyncedAssetBundle,
    animationName: string,
    animationSpeed = 0.25,
    loop = true
  ): void {
    if (this.currentAnim === animationName && this.albedoSprite.playing) {
      return;
    }

    const frames = bundle.diffuse.animations[animationName];
    if (!frames) return;

    this.currentAnim = animationName;
    this.albedoSprite.textures = frames;
    this.albedoSprite.animationSpeed = animationSpeed;
    this.albedoSprite.loop = loop;

    if (this.normalSprite && bundle.normal?.animations[animationName]) {
      this.normalSprite.textures = bundle.normal.animations[animationName];
    }

    if (this.emissiveSprite) {
      this.emissiveSprite.textures =
        bundle.emissive?.animations[animationName] ?? frames;
    }

    this.albedoSprite.gotoAndPlay(0);
    this.normalSprite?.gotoAndStop(0);
    this.emissiveSprite?.gotoAndStop(0);
  }

  public destroy(): void {
    this.albedoSprite.destroy();
    this.normalSprite?.destroy();
    this.emissiveSprite?.destroy();
  }
}
```

---

## 4. `tools/render_spritesheet_passes.py` (Blender 4.x / 5.x Exporter)
Run from Blender's Scripting tab or headless CLI (`blender -b hero.blend -P tools/render_spritesheet_passes.py`). Materials with an **Emission shader (`Strength > 1.5`)** write bright HDR color into `emissive.png` while opaque geometry writes `Alpha = 1.0`.

```python
import bpy
import json
import math
import os

# ==============================================================================
# CONFIGURATION
# ==============================================================================
OUTPUT_DIR = bpy.path.abspath("//exported_spritesheets/hero")
FRAME_SIZE = 256          # Width & height of each rendered frame in pixels
FRAME_STEP = 2            # Render every Nth timeline frame (2 = 30fps from 60fps anim)
DIRECTIONS = 8            # Number of camera rotation angles (e.g., 1, 4, or 8)
CAMERA_PITCH_DEG = 25.0   # Top-down action tilt angle (0 = side-scroller, 35 = isometric)
ORTHO_SCALE = 3.2         # Adjust to frame your character with ~10% margin


def ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def setup_camera_rig() -> tuple[bpy.types.Object, bpy.types.Object]:
    """Creates an orthographic camera parented to an origin turntable pivot."""
    pivot = bpy.data.objects.get("SpritePivot")
    if pivot is None:
        pivot = bpy.data.objects.new("SpritePivot", None)
        bpy.context.scene.collection.objects.link(pivot)
    pivot.location = (0.0, 0.0, 1.0)

    cam_obj = bpy.data.objects.get("SpriteCamera")
    if cam_obj is None:
        cam_data = bpy.data.cameras.new("SpriteCamera")
        cam_obj = bpy.data.objects.new("SpriteCamera", cam_data)
        bpy.context.scene.collection.objects.link(cam_obj)

    cam_obj.data.type = 'ORTHO'
    cam_obj.data.ortho_scale = ORTHO_SCALE
    cam_obj.parent = pivot

    pitch_rad = math.radians(90.0 - CAMERA_PITCH_DEG)
    cam_obj.location = (0.0, -10.0, 0.0)
    cam_obj.rotation_euler = (pitch_rad, 0.0, 0.0)

    bpy.context.scene.camera = cam_obj
    return pivot, cam_obj


def configure_render_settings() -> None:
    scene = bpy.context.scene
    scene.render.engine = (
        'BLENDER_EEVEE_NEXT'
        if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items
        else 'BLENDER_EEVEE'
    )
    scene.render.resolution_x = FRAME_SIZE
    scene.render.resolution_y = FRAME_SIZE
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    view_layer = bpy.context.view_layer
    view_layer.use_pass_normal = True
    view_layer.use_pass_emit = True


def setup_compositor_outputs(base_dir: str) -> dict[str, bpy.types.CompositorNodeOutputFile]:
    """Routes Diffuse, Camera-Space Normal, and Emission passes to separate PNG sequences."""
    scene = bpy.context.scene
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()

    rl_node = tree.nodes.new(type='CompositorNodeRLayers')
    rl_node.location = (-400, 0)

    outputs = {}

    # 1. Diffuse / Combined Pass
    out_diffuse = tree.nodes.new(type='CompositorNodeOutputFile')
    out_diffuse.label = "DiffuseOutput"
    out_diffuse.base_path = os.path.join(base_dir, "frames_diffuse")
    out_diffuse.file_slots[0].path = "frame_"
    out_diffuse.location = (200, 250)
    tree.links.new(rl_node.outputs['Image'], out_diffuse.inputs[0])
    outputs['diffuse'] = out_diffuse

    # 2. Camera-Space Normal Pass (remapped from [-1, 1] -> [0, 1] RGB, masked by Alpha)
    vec_transform = tree.nodes.new(type='CompositorNodeVectorMath')
    vec_transform.operation = 'MULTIPLY_ADD'
    vec_transform.inputs[1].default_value = (0.5, 0.5, 0.5)
    vec_transform.inputs[2].default_value = (0.5, 0.5, 0.5)
    vec_transform.location = (-100, 0)
    tree.links.new(rl_node.outputs['Normal'], vec_transform.inputs[0])

    set_alpha_norm = tree.nodes.new(type='CompositorNodeSetAlpha')
    set_alpha_norm.mode = 'REPLACE_ALPHA'
    set_alpha_norm.location = (60, 0)
    tree.links.new(vec_transform.outputs['Vector'], set_alpha_norm.inputs['Image'])
    tree.links.new(rl_node.outputs['Alpha'], set_alpha_norm.inputs['Alpha'])

    out_normal = tree.nodes.new(type='CompositorNodeOutputFile')
    out_normal.label = "NormalOutput"
    out_normal.base_path = os.path.join(base_dir, "frames_normal")
    out_normal.file_slots[0].path = "frame_"
    out_normal.location = (260, 0)
    tree.links.new(set_alpha_norm.outputs['Image'], out_normal.inputs[0])
    outputs['normal'] = out_normal

    # 3. Emissive + Occluder Pass (RGB = Emit, Alpha = Solid Silhouette)
    set_alpha_emit = tree.nodes.new(type='CompositorNodeSetAlpha')
    set_alpha_emit.mode = 'REPLACE_ALPHA'
    set_alpha_emit.location = (60, -250)
    tree.links.new(rl_node.outputs['Emit'], set_alpha_emit.inputs['Image'])
    tree.links.new(rl_node.outputs['Alpha'], set_alpha_emit.inputs['Alpha'])

    out_emissive = tree.nodes.new(type='CompositorNodeOutputFile')
    out_emissive.label = "EmissiveOutput"
    out_emissive.base_path = os.path.join(base_dir, "frames_emissive")
    out_emissive.file_slots[0].path = "frame_"
    out_emissive.location = (260, -250)
    tree.links.new(set_alpha_emit.outputs['Image'], out_emissive.inputs[0])
    outputs['emissive'] = out_emissive

    return outputs


def pack_spritesheet_and_json(
    pass_name: str,
    frame_records: list[dict],
    base_dir: str,
) -> None:
    """Packs individual rendered frames into a grid PNG atlas + PixiJS JSON."""
    total = len(frame_records)
    if total == 0:
        return

    cols = math.ceil(math.sqrt(total))
    rows = math.ceil(total / cols)
    sheet_w = cols * FRAME_SIZE
    sheet_h = rows * FRAME_SIZE

    atlas_json = {
        "frames": {},
        "animations": {},
        "meta": {
            "app": "PixiJS-Blender-Pipeline",
            "version": "1.0",
            "image": f"{pass_name}.png",
            "format": "RGBA8888",
            "size": {"w": sheet_w, "h": sheet_h},
            "scale": "1",
        },
    }

    sheet_img = bpy.data.images.new(
        name=f"Sheet_{pass_name}",
        width=sheet_w,
        height=sheet_h,
        alpha=True,
    )
    sheet_pixels = [0.0] * (sheet_w * sheet_h * 4)

    for idx, rec in enumerate(frame_records):
        col = idx % cols
        row = idx // cols
        x_px = col * FRAME_SIZE
        y_px_top = row * FRAME_SIZE
        y_px_bottom = sheet_h - y_px_top - FRAME_SIZE

        img_path = rec["files"][pass_name]
        loaded = bpy.data.images.load(img_path)
        src_pixels = list(loaded.pixels)

        for py in range(FRAME_SIZE):
            src_row_start = py * FRAME_SIZE * 4
            dst_row_start = ((y_px_bottom + py) * sheet_w + x_px) * 4
            sheet_pixels[dst_row_start : dst_row_start + FRAME_SIZE * 4] = src_pixels[
                src_row_start : src_row_start + FRAME_SIZE * 4
            ]

        bpy.data.images.remove(loaded)

        frame_key = rec["key"]
        atlas_json["frames"][frame_key] = {
            "frame": {"x": x_px, "y": y_px_top, "w": FRAME_SIZE, "h": FRAME_SIZE},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": FRAME_SIZE, "h": FRAME_SIZE},
            "sourceSize": {"w": FRAME_SIZE, "h": FRAME_SIZE},
            "anchor": {"x": 0.5, "y": 0.5},
        }
        atlas_json["animations"].setdefault(rec["anim"], []).append(frame_key)

    sheet_img.pixels = sheet_pixels
    sheet_img.filepath_raw = os.path.join(base_dir, f"{pass_name}.png")
    sheet_img.file_format = 'PNG'
    sheet_img.save()
    bpy.data.images.remove(sheet_img)

    json_path = os.path.join(base_dir, f"{pass_name}.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(atlas_json, f, indent=2)


def run_export() -> None:
    ensure_dir(OUTPUT_DIR)
    configure_render_settings()
    pivot, _ = setup_camera_rig()
    outputs = setup_compositor_outputs(OUTPUT_DIR)

    scene = bpy.context.scene
    start_f = scene.frame_start
    end_f = scene.frame_end

    frame_records = []

    for dir_idx in range(DIRECTIONS):
        angle_deg = dir_idx * (360.0 / DIRECTIONS)
        pivot.rotation_euler = (0.0, 0.0, math.radians(angle_deg))

        for frame in range(start_f, end_f + 1, FRAME_STEP):
            scene.frame_set(frame)
            tag = f"dir{dir_idx}_f{frame:04d}"

            for pass_name, node in outputs.items():
                node.file_slots[0].path = f"{tag}_"

            bpy.ops.render.render(write_still=False)

            frame_records.append(
                {
                    "key": f"hero_{tag}.png",
                    "anim": f"action_dir{dir_idx}",
                    "files": {
                        pass_name: os.path.join(
                            OUTPUT_DIR,
                            f"frames_{pass_name}",
                            f"{tag}_{frame:04d}.png",
                        )
                        for pass_name in outputs
                    },
                }
            )

    for pass_name in ("diffuse", "normal", "emissive"):
        pack_spritesheet_and_json(pass_name, frame_records, OUTPUT_DIR)

    print(f"[PixiJS Exporter] Exported {len(frame_records)} frames to {OUTPUT_DIR}")


if __name__ == "__main__":
    run_export()
```
