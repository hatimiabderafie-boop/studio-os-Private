"""Étapes images et clips du mode session (voir gen_session.py)."""

from __future__ import annotations

import os

from . import gen_session as gs
from . import models, prompts, verifiers
from .errors import Blocked
from .jobs_videos import frames
from .ledger import Ledger

MAX_ATTEMPTS = 3


def _project(db, job):
    pid = job.row["project_id"]
    p = (db.select("projects", f"id=eq.{pid}&select=*") or [None])[0]
    if not p:
        raise Blocked("Projet introuvable.")
    return pid, p


def _attempts(db, shot_id: str, kind: str) -> int:
    return len([t for t in db.select("gen_tasks", f"shot_id=eq.{shot_id}&kind=eq.{kind}&select=id")])


def _summary(db, pid, kind, ledger, collected, prepared, weak):
    pending = len(gs.open_tasks(db, pid, kind))
    return {"collectes": collected, "preparees": prepared, "en_attente": pending, "a_verifier": weak,
            "credits_depenses": round(ledger.job_cost, 2), "credits_engages": round(ledger.open_cost, 2)}


def images(db, job, work, verify=None) -> dict:
    verify = verify or verifiers.verify_image
    pid, p = _project(db, job)
    if not p.get("path_ok"):
        raise Blocked("Le trajet n'est pas validé : valide-le avant de générer les images.")
    ledger = Ledger(db, job, p)
    ledger.open_cost = gs.committed(db, pid)
    aspect = p.get("format") or "16:9"
    ids = set(job.row.get("shot_ids") or [])
    shots = [s for s in (db.select("shots", f"project_id=eq.{pid}&select=*&order=n") or []) if s.get("src_path") and (not ids or s["id"] in ids)]
    by_id = {s["id"]: s for s in shots}
    collected, prepared, weak = 0, 0, []

    for t in [t for t in gs.open_tasks(db, pid, "image") if t["status"] == "done"]:
        s = by_id.get(t["shot_id"])
        if not s:
            continue
        render = open(db.download(s["src_path"], os.path.join(work, f"src{s['n']}.png")), "rb").read()
        data = gs.fetch(db, t["result_url"], work, f"res_{t['id']}.png")
        spent = float(t.get("credits_spent") or t["est_credits"])
        ledger.open_cost -= float(t["est_credits"])
        ledger.record(f"image {s['n']}", t["model"], spent, float(t["est_credits"]))
        try:
            v = verify(render, data, p.get("finitions") or "", None, job.log)
        except PermissionError as e:
            raise Blocked(f"{e} Image reçue mais non vérifiée : ajoute la clé et relance.") from None
        job.log(f"Image {s['n']} (essai {t['attempt']}) : {v['verdict']} ({v['score']}/10).")
        if v["verdict"] == "OK" or t["attempt"] >= 2:
            note = None if v["verdict"] == "OK" else f"À vérifier : {v['cause']}"
            f = os.path.join(work, f"img_{s['n']:02d}.png")
            open(f, "wb").write(data)
            path = db.upload(f"projects/{pid}/images/{s['n']:02d}.png", f)
            db.update("shots", f"id=eq.{s['id']}", {"img_path": path, "prompt_img": t["prompt"], "valid_me": False,
                                                    "valid_client": False, "note": note})
            gs.finish_task(db, t, "collected")
            s["img_path"] = path
            collected += 1
            if note:
                weak.append(s["n"])
        else:
            gs.finish_task(db, t, "rejected")
            gs.add_task(db, ledger, job, p, s, "image", t["model"], t["attempt"] + 1,
                        t["prompt"] + f"\nFIX        {v['cause']}", t["input_urls"], aspect)
            prepared += 1

    busy = {t["shot_id"] for t in gs.open_tasks(db, pid, "image")}
    refs = [db.sign(r["path"]) for r in (db.select("refs", f"project_id=eq.{pid}&select=path&order=ordre") or [])]
    for s in shots:
        if s.get("img_path") or s["id"] in busy:
            continue
        if _attempts(db, s["id"], "image") >= MAX_ATTEMPTS:
            job.log(f"Image {s['n']} : {MAX_ATTEMPTS} tâches déjà tentées, j'arrête.")
            weak.append(s["n"])
            continue
        gs.add_task(db, ledger, job, p, s, "image", "image", _attempts(db, s["id"], "image") + 1,
                    prompts.image_prompt(p, s, aspect), [db.sign(s["src_path"])] + refs, aspect)
        prepared += 1
    return _summary(db, pid, "image", ledger, collected, prepared, weak)


def clips(db, job, work, verify=None) -> dict:
    verify = verify or verifiers.verify_clip
    pid, p = _project(db, job)
    shots = db.select("shots", f"project_id=eq.{pid}&select=*&order=n") or []
    if len(shots) < 2:
        raise Blocked("Il faut au moins 2 images pour faire un clip.")
    for s in shots:
        if not (s.get("img_path") and s.get("valid_me") and s.get("valid_client")):
            raise Blocked(f"Image {s['n']} pas encore validée (Moi + Client) : aucune vidéo avant ça.")
    ledger = Ledger(db, job, p)
    ledger.open_cost = gs.committed(db, pid)
    aspect, seconds = p.get("format") or "16:9", 5
    by_id = {s["id"]: s for s in shots}
    nxt = {a["id"]: b for a, b in zip(shots, shots[1:])}
    collected, prepared, weak = 0, 0, []

    for t in [t for t in gs.open_tasks(db, pid, "clip") if t["status"] == "done"]:
        a = by_id[t["shot_id"]]
        data = gs.fetch(db, t["result_url"], work, f"res_{t['id']}.mp4")
        f = os.path.join(work, f"clip_{a['n']}_{t['model']}.mp4")
        open(f, "wb").write(data)
        ledger.open_cost -= float(t["est_credits"])
        ledger.record(f"clip {a['n']}→{a['n'] + 1}", t["model"], float(t.get("credits_spent") or t["est_credits"]), float(t["est_credits"]))
        pv = []
        if a.get("move_preview_path"):
            pv = frames(db.download(a["move_preview_path"], os.path.join(work, f"prev{a['n']}.mp4")), work, f"pv{a['n']}")
        try:
            v = verify(pv, frames(f, work, f"cl{a['n']}{t['model']}"), a.get("move") or "", job.log)
        except PermissionError as e:
            raise Blocked(f"{e} Clip reçu mais non vérifié : ajoute la clé et relance.") from None
        job.log(f"Clip {a['n']} avec {t['model']} : {v['verdict']} ({v['score']}/10).")
        up = models.next_rung(t["model"])
        if v["verdict"] == "OK" or not up:
            note = t["model"] + ("" if v["verdict"] == "OK" else f" — À vérifier : {v['cause']}")
            path = db.upload(f"projects/{pid}/clips/{a['n']:02d}.mp4", f)
            db.update("shots", f"id=eq.{a['id']}", {"clip_path": path, "method": models.METHOD[t["model"]], "note": note})
            gs.finish_task(db, t, "collected")
            collected += 1
            if v["verdict"] != "OK":
                weak.append(a["n"])
        else:
            gs.finish_task(db, t, "rejected")
            gs.add_task(db, ledger, job, p, a, "clip", up, t["attempt"] + 1, t["prompt"] + f"\nFIX        {v['cause']}",
                        t["input_urls"], aspect, seconds)
            prepared += 1

    busy = {t["shot_id"] for t in gs.open_tasks(db, pid, "clip")}
    for a in shots[:-1]:
        if a.get("clip_path") or a["id"] in busy:
            continue
        b = nxt[a["id"]]
        urls = [db.sign(a["img_path"]), db.sign(b["img_path"])] + ([db.sign(a["move_preview_path"])] if a.get("move_preview_path") else [])
        gs.add_task(db, ledger, job, p, a, "clip", models.next_rung(None), _attempts(db, a["id"], "clip") + 1,
                    prompts.clip_prompt(a, seconds, aspect), urls, aspect, seconds)
        prepared += 1
    return _summary(db, pid, "clip", ledger, collected, prepared, weak)
