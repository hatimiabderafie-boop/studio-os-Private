"""Job plan3d : projet → spec (fournie ou lue du plan) → trajet vérifié → rendus → base de données."""

from __future__ import annotations

import mimetypes
import os

from . import plan3d
from .defaults import complete
from .errors import Blocked


def handle(db, job, work: str) -> dict:
    pid = job.row["project_id"]
    rows = db.select("projects", f"id=eq.{pid}&select=*")
    if not rows:
        raise Blocked("Projet introuvable.")
    p = rows[0]
    if p.get("path_ok"):
        raise Blocked("Trajet déjà validé : rouvre-le avant de reconstruire.")
    if not p.get("brief_ok"):
        raise Blocked("Le brief n'est pas validé.")

    spec = p.get("spec")
    if spec:
        job.log("Spec fournie : lecture du plan sautée.")
    else:
        if not p.get("plan_path"):
            raise Blocked("Pas de plan 2D dans le brief.")
        local = db.download(p["plan_path"], os.path.join(work, os.path.basename(p["plan_path"])))
        mime = mimetypes.guess_type(local)[0] or "image/png"
        from .reader import read_plan

        try:
            sheet, spec = read_plan(open(local, "rb").read(), mime, p.get("finitions") or "", p.get("faits") or "", job.log)
        except PermissionError as e:
            raise Blocked(f"{e} Ajoute la clé, ou fournis une spec JSON dans l'étape Plan → 3D.") from None
        except ValueError as e:
            raise Blocked(str(e)) from None
        db.update("projects", f"id=eq.{pid}", {"plan_sheet": sheet})
        job.log("Fiche d'extraction §9.1 enregistrée.")

    spec = complete(spec)
    spec["name"] = f"p_{pid[:8]}"
    out = os.path.join(work, "out")
    quality = "test" if p.get("test", True) else "final"
    res = plan3d.run(spec, out, quality, log=job.log)

    prefix = f"projects/{pid}/plan3d/{job.id}"
    top = db.upload(f"{prefix}/topview.png", res.topview)
    stills = [db.upload(f"{prefix}/{os.path.basename(s)}", s) for s in res.stills]
    prevs = [db.upload(f"{prefix}/{os.path.basename(v)}", v) for v in res.previews]
    job.log(f"Fichiers envoyés : {1 + len(stills) + len(prevs)}.")

    report = {**res.report, "fixes": res.fixes}
    db.update("projects", f"id=eq.{pid}", {"spec": res.spec, "path_img": top, "path_report": report, "path_ok": False})

    if res.report["walls_crossed"] == 0:
        db.delete("shots", f"project_id=eq.{pid}")
        shots = []
        n_pts = len(res.spec["walkthrough"]["waypoints"])
        for i in range(n_pts):
            w = res.spec["walkthrough"]["waypoints"][i]
            from .geometry import room_at, room_label

            room = room_at(res.spec, w["x"], w["y"])
            shots.append({
                "project_id": pid,
                "n": i + 1,
                "scene": room_label(room) if room else None,
                "action": res.notes[i] or None,
                "src_path": stills[i] if i < len(stills) else None,
                "move": res.moves[i] if i < len(res.moves) else None,
                "move_preview_path": prevs[i] if i < len(prevs) else None,
            })
        db.insert("shots", shots)
        job.log(f"{len(shots)} points de passage enregistrés ({len(prevs)} segments).")

    for old in db.select("jobs", f"project_id=eq.{pid}&action=eq.plan3d&statut=eq.terminé&select=id") or []:
        db.remove_prefix(f"projects/{pid}/plan3d/{old['id']}")
    return {"verdict": res.report["verdict"], "points": res.report.get("points"), "walls_crossed": res.report["walls_crossed"],
            "seconds_total": res.report.get("seconds_total"), "topview": top}
