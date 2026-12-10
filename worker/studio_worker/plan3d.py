"""
Action plan3d (gratuite) : spec → trajet vérifié → vue de dessus → rendus → aperçus MP4.

Utilisable seul pour tester :
    python -m studio_worker.plan3d spec.json outdir [--quality test|final] [--max-segments N]
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from dataclasses import dataclass

from . import geometry as g
from .planner import repair
from .topview import render_topview

BLENDER_PY = os.environ.get("BLENDER_PYTHON", sys.executable)


@dataclass
class Plan3dResult:
    spec: dict
    report: dict
    fixes: list
    topview: str
    stills: list          # chemins locaux wp_NN.png
    previews: list        # chemins locaux seg_NN.mp4
    moves: list           # description chiffrée par segment
    notes: list           # note de chaque point


def encode_mp4(frames_dir: str, out: str, nframes: int, step: int = int(os.environ.get("STUDIO_PREVIEW_STEP", "2"))):
    vf = ["-vf", f"tpad=stop_mode=clone:stop={step},minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir"] if step > 1 else []
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(24 // step), "-pattern_type", "glob",
         "-i", os.path.join(frames_dir, "*.png"), *vf, "-r", "24", "-frames:v", str(nframes),
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "veryfast", "-movflags", "+faststart", out],
        check=True,
    )


def run(spec: dict, outdir: str, quality: str = "test", log=print, max_segments: int | None = None,
        stills: bool = True, previews: bool = True) -> Plan3dResult:
    os.makedirs(outdir, exist_ok=True)
    spec, segs, report, fixes = repair(spec)
    for f in fixes:
        log(f)
    log(f"Vérificateur trajet : {report['verdict']} — {len(report['errors'])} erreur(s), {report['walls_crossed']} mur traversé.")
    for e in report["errors"]:
        log("  ✗ " + e)

    moves = [g.describe(spec, s) for s in segs]
    notes = [w.get("note", "") for w in spec["walkthrough"]["waypoints"]]
    top = render_topview(spec, segs, os.path.join(outdir, "topview.png"), report)
    log("Vue de dessus prête.")
    with open(os.path.join(outdir, "spec.json"), "w", encoding="utf-8") as fh:
        json.dump(spec, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(outdir, "report.json"), "w", encoding="utf-8") as fh:
        json.dump({**report, "fixes": fixes, "moves": moves}, fh, ensure_ascii=False, indent=1)

    if report["walls_crossed"] > 0:
        log("Trajet refusé (mur traversé) : pas de rendu.")
        return Plan3dResult(spec, report, fixes, top, [], [], moves, notes)

    use = segs[:max_segments] if max_segments else segs
    job = {
        "spec": spec,
        "segments": [{"n": s.n, "frames": s.frames} for s in use],
        "outdir": outdir,
        "quality": quality,
        "stills": stills,
        "previews": previews,
    }
    job_path = os.path.join(outdir, "blender_job.json")
    with open(job_path, "w", encoding="utf-8") as fh:
        json.dump(job, fh)
    total = sum(len(s.frames) for s in use)
    log(f"Blender : {len(spec['walkthrough']['waypoints'])} rendus + {len(use)} aperçus ({total} images).")
    proc = subprocess.Popen(
        [BLENDER_PY, "-m", "studio_worker.blender_render", job_path],
        cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    tail: list[str] = []
    for line in proc.stdout:  # type: ignore[union-attr]
        line = line.rstrip()
        tail = (tail + [line])[-30:]
        if line.startswith("[studio]"):
            log(line.replace("[studio] ", "Blender : "))
    if proc.wait() != 0:
        raise RuntimeError("Blender a échoué :\n" + "\n".join(tail[-10:]))

    stills_out = sorted(os.path.join(outdir, f) for f in os.listdir(outdir) if f.startswith("wp_") and f.endswith(".png"))
    prev_out = []
    for s in use if previews else []:
        d = os.path.join(outdir, f"seg_{s.n:02d}")
        mp4 = os.path.join(outdir, f"seg_{s.n:02d}.mp4")
        encode_mp4(d, mp4, min(len(s.frames), int(os.environ.get("STUDIO_MAX_FRAMES", "100000"))))
        prev_out.append(mp4)
    log(f"Aperçus vidéo : {len(prev_out)} MP4.")
    return Plan3dResult(spec, report, fixes, top, stills_out, prev_out, moves, notes)


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("outdir")
    ap.add_argument("--quality", default="test")
    ap.add_argument("--max-segments", type=int, default=None)
    ap.add_argument("--no-stills", action="store_true")
    a = ap.parse_args()
    r = run(json.load(open(a.spec, encoding="utf-8")), a.outdir, a.quality, max_segments=a.max_segments, stills=not a.no_stills)
    print(json.dumps({"verdict": r.report["verdict"], "stills": len(r.stills), "previews": r.previews}, ensure_ascii=False))
