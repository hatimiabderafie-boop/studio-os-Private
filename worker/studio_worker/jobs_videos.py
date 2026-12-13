"""
Job videos : un clip par segment (image n → image n+1). Échelle de repli (models.LADDER) :
on commence par le palier le moins cher, le vérificateur compare au mouvement de l'aperçu 3D,
« À REFAIRE » → palier suivant. Si aucun ne passe, on garde le meilleur et on le note sur le plan.
Les 2 validations (Moi + Client) de chaque image sont exigées avant toute dépense vidéo.
"""

from __future__ import annotations

import os
import subprocess

from . import models, prompts, verifiers
from .errors import Blocked
from .ledger import Ledger
from .provider import get_provider

SECONDS = 5


def frames(path: str, work: str, tag: str, n: int = 4) -> list[bytes]:
    """n images réparties du début à la fin de la vidéo."""
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                         "-of", "csv=p=0", path]).decode().strip() or 0)
    out = []
    for i in range(n):
        t = max(0.0, min(dur - 0.05, dur * i / (n - 1))) if n > 1 else 0.0
        f = os.path.join(work, f"{tag}_{i}.png")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1", f], check=True)
        out.append(open(f, "rb").read())
    return out


def handle(db, job, work: str, provider=None, verify=None) -> dict:
    pid = job.row["project_id"]
    p = (db.select("projects", f"id=eq.{pid}&select=*") or [None])[0]
    if not p:
        raise Blocked("Projet introuvable.")
    if provider is None and (os.environ.get("GEN_MODE") or p.get("gen_mode") or "session") == "session":
        from . import session_stages
        return session_stages.clips(db, job, work, verify)
    shots = db.select("shots", f"project_id=eq.{pid}&select=*&order=n") or []
    if len(shots) < 2:
        raise Blocked("Il faut au moins 2 images pour faire un clip.")
    for s in shots:
        if not (s.get("img_path") and s.get("valid_me") and s.get("valid_client")):
            raise Blocked(f"Image {s['n']} pas encore validée (Moi + Client) : aucune vidéo avant ça.")
    provider = provider or get_provider()
    verify = verify or verifiers.verify_clip
    ledger = Ledger(db, job, p)
    res = "720p" if p.get("test", True) else "1080p"
    aspect = p.get("format") or "16:9"
    ids = set(job.row.get("shot_ids") or [])
    made, weak = 0, []
    for a, b in zip(shots, shots[1:]):
        if ids and a["id"] not in ids:
            continue
        if a.get("clip_path"):
            continue
        start = open(db.download(a["img_path"], os.path.join(work, f"s{a['n']}.png")), "rb").read()
        end = open(db.download(b["img_path"], os.path.join(work, f"s{b['n']}.png")), "rb").read()
        prev_frames, motion = [], None
        if a.get("move_preview_path"):
            pv = db.download(a["move_preview_path"], os.path.join(work, f"prev{a['n']}.mp4"))
            prev_frames = frames(pv, work, f"pv{a['n']}")
            motion = open(pv, "rb").read()
        prompt = prompts.clip_prompt(a, SECONDS, aspect)
        model, best, cause = models.next_rung(None), None, None
        while model:
            est = provider.estimate_clip(model, res, SECONDS)
            try:
                ledger.check(est)
            except Blocked:
                if best:
                    break
                raise
            full = prompt + (f"\nFIX        {cause}" if cause else "")
            out = provider.clip(model, full, start, end, motion, SECONDS, res, aspect)
            ledger.record(f"clip {a['n']}→{b['n']}", f"{model} {res}", out.credits, est)
            f = os.path.join(work, f"clip_{a['n']}_{model}.mp4")
            open(f, "wb").write(out.data)
            try:
                v = verify(prev_frames, frames(f, work, f"cl{a['n']}{model}"), a.get("move") or "", job.log)
            except PermissionError as e:
                raise Blocked(f"{e} Clip généré mais non vérifié : ajoute la clé et relance.") from None
            job.log(f"Clip {a['n']}→{b['n']} avec {model} : {v['verdict']} ({v['score']}/10).")
            if best is None or v["score"] > best[2]["score"]:
                best = (model, out, v, f)
            if v["verdict"] == "OK":
                break
            cause, model = v["cause"], models.next_rung(model)
        model, out, v, f = best
        path = db.upload(f"projects/{pid}/clips/{a['n']:02d}.mp4", f)
        note = f"{model}" + ("" if v["verdict"] == "OK" else f" — À vérifier : {v['cause']}")
        db.update("shots", f"id=eq.{a['id']}", {"clip_path": path, "hf_clip_id": out.remote_id,
                                                "method": models.METHOD[model], "note": note})
        made += 1
        if v["verdict"] != "OK":
            weak.append(a["n"])
    return {"clips": made, "a_verifier": weak, "credits": round(ledger.job_cost, 2)}
