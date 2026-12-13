"""Job images : rendu 3D + références → image réaliste par point de passage, vérifiée, 1 régénération max."""

from __future__ import annotations

import os

from . import models, prompts, verifiers
from .errors import Blocked
from .ledger import Ledger
from .provider import get_provider

IMAGE_MODEL = "image"


def _res(project: dict) -> str:
    return "1K" if project.get("test", True) else "2K"


def handle(db, job, work: str, provider=None, verify=None) -> dict:
    pid = job.row["project_id"]
    p = (db.select("projects", f"id=eq.{pid}&select=*") or [None])[0]
    if not p:
        raise Blocked("Projet introuvable.")
    if provider is None and (os.environ.get("GEN_MODE") or p.get("gen_mode") or "session") == "session":
        from . import session_stages
        return session_stages.images(db, job, work, verify)
    if not p.get("path_ok"):
        raise Blocked("Le trajet n'est pas validé : valide-le avant de générer les images.")
    ids = job.row.get("shot_ids") or []
    shots = db.select("shots", f"project_id=eq.{pid}&select=*&order=n") or []
    shots = [s for s in shots if (not ids or s["id"] in ids) and s.get("src_path")]
    if not shots:
        raise Blocked("Aucun point de passage avec rendu 3D.")
    provider = provider or get_provider()
    verify = verify or verifiers.verify_image
    ledger = Ledger(db, job, p)
    res, aspect = _res(p), p.get("format") or "16:9"
    refs = [db.download(r["path"], os.path.join(work, f"ref_{i}")) for i, r in enumerate(
        db.select("refs", f"project_id=eq.{pid}&select=path&order=ordre") or [])]
    ref_bytes = [open(f, "rb").read() for f in refs]
    done, kept = 0, []
    prev = None
    for s in shots:
        render = open(db.download(s["src_path"], os.path.join(work, f"src_{s['n']}.png")), "rb").read()
        prompt = prompts.image_prompt(p, s, aspect)
        best, cause = None, None
        for attempt in (1, 2):
            est = provider.estimate_image(IMAGE_MODEL, res)
            ledger.check(est)
            full = prompt + (f"\nFIX        {cause}" if cause else "")
            out = provider.image(IMAGE_MODEL, full, [render] + ref_bytes, aspect, res)
            ledger.record(f"image {s['n']}", f"{IMAGE_MODEL} {res}", out.credits, est)
            try:
                v = verify(render, out.data, p.get("finitions") or "", prev, job.log)
            except PermissionError as e:
                raise Blocked(f"{e} Images générées mais non vérifiées : ajoute la clé et relance.") from None
            job.log(f"Image {s['n']} tentative {attempt} : {v['verdict']} ({v['score']}/10).")
            if best is None or v["score"] > best[1]["score"]:
                best = (out, v)
            if v["verdict"] == "OK":
                break
            cause = v["cause"]
        out, v = best
        path = db.upload(f"projects/{pid}/images/{s['n']:02d}.png", _write(work, s["n"], out.data))
        note = None if v["verdict"] == "OK" else f"À vérifier : {v['cause']}"
        db.update("shots", f"id=eq.{s['id']}", {"img_path": path, "hf_img_id": out.remote_id, "prompt_img": prompt,
                                                "valid_me": False, "valid_client": False, "note": note})
        prev = out.data
        done += 1
        if note:
            kept.append(s["n"])
    job.log(f"{done} image(s) générées ; {job.row['id'][:8]} coût {ledger.job_cost:.2f} cr.")
    return {"images": done, "a_verifier": kept, "credits": round(ledger.job_cost, 2)}


def _write(work: str, n: int, data: bytes) -> str:
    path = os.path.join(work, f"img_{n:02d}.png")
    with open(path, "wb") as fh:
        fh.write(data)
    return path
