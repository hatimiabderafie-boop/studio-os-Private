"""
Rendus Blender (à lancer avec le Python qui a `bpy`) :
    python -m studio_worker.blender_render job.json

job.json = {"spec": {...}, "segments": [{"n": 1, "frames": [[x, y, yaw], ...]}], "outdir": "...",
            "quality": "test" | "final", "stills": true, "previews": true}

Sorties dans outdir : wp_01.png … (un rendu par point de passage),
seg_01/0001.png … (images de l'aperçu de chaque segment, montées ensuite en MP4 par FFmpeg).
"""

import json
import os
import sys

import bpy

from . import archgen as A
from .geometry import CAM_Z

QUALITY = {
    # mode test = images 1280×720 (base des images réalistes) ; aperçus vidéo 960×540 ; livraison = 1920×1080
    "test": dict(still=(1280, 720), still_samples=72, prev=(960, 540), prev_samples=4),
    "final": dict(still=(1920, 1080), still_samples=160, prev=(1280, 720), prev_samples=10),
}
LENS = 21.0
# Une image sur deux est rendue (12 i/s), FFmpeg recrée le 24 i/s par interpolation de mouvement.
PREVIEW_STEP = int(os.environ.get("STUDIO_PREVIEW_STEP", "2"))


def build(spec):
    A.wipe_scene()
    lib = A.build_material_library(spec)
    A.build_shell(spec, lib)
    A.build_openings_details(spec, lib)
    A.build_skirting(spec, lib)
    A.build_exterior(spec, lib)
    A.build_furniture(spec, lib)
    A.build_lighting(spec)


def set_quality(samples, res, fast=False):
    sc = bpy.context.scene
    A.setup_render("preview")
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    if fast:
        # Aperçu de mouvement : la géométrie et le cadrage comptent, pas la lumière fine.
        sc.render.use_persistent_data = True  # la scène n'est pas reconstruite à chaque image
        for k in ("max_bounces", "diffuse_bounces", "glossy_bounces", "transmission_bounces"):
            setattr(sc.cycles, k, 3)
        sc.cycles.caustics_reflective = False
        sc.cycles.caustics_refractive = False
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
        try:
            sc.cycles.denoising_prefilter = "FAST"
            sc.cycles.denoising_quality = "FAST"
        except (AttributeError, TypeError):
            pass
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100


def main():
    job = json.load(open(sys.argv[-1], encoding="utf-8"))
    spec, out = job["spec"], job["outdir"]
    q = QUALITY[job.get("quality", "test")]
    os.makedirs(out, exist_ok=True)
    build(spec)
    sc = bpy.context.scene

    if job.get("stills", True):
        set_quality(q["still_samples"], q["still"])
        for i, w in enumerate(spec["walkthrough"]["waypoints"], start=1):
            cam = A.make_camera(f"wp_{i:02d}", (w["x"], w["y"], CAM_Z), w["yaw"], w.get("pitch", 0.0), LENS)
            A.render_to(cam, os.path.join(out, f"wp_{i:02d}.png"), q["still"])
            print(f"[studio] still {i}", flush=True)

    if job.get("previews", True):
        set_quality(q["prev_samples"], q["prev"], fast=True)
        sc.render.fps = 24
        for seg in job["segments"]:
            frames = seg["frames"][: int(os.environ.get("STUDIO_MAX_FRAMES", "100000"))]
            x, y, yaw = frames[0]
            cam = A.make_camera(f"seg_{seg['n']:02d}", (x, y, CAM_Z), yaw, 0.0, LENS)
            for f, (x, y, yaw) in enumerate(frames, start=1):
                cam.location = (x, y, CAM_Z)
                cam.rotation_euler = (A.math.radians(90.0), 0.0, A.math.radians(yaw))
                cam.keyframe_insert("location", frame=f)
                cam.keyframe_insert("rotation_euler", frame=f)
            sc.camera = cam
            sc.frame_start, sc.frame_end = 1, len(frames)
            sc.frame_step = PREVIEW_STEP
            d = os.path.join(out, f"seg_{seg['n']:02d}")
            os.makedirs(d, exist_ok=True)
            sc.render.filepath = os.path.join(d, "")
            sc.render.image_settings.file_format = "PNG"
            bpy.ops.render.render(animation=True)
            print(f"[studio] preview {seg['n']} ({len(frames)} images)", flush=True)


if __name__ == "__main__":
    main()
