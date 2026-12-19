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
