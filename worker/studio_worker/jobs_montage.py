"""Job montage (AV-WF-01 §12, §18, §20) : clips du walkthrough → film final.

- Walkthrough collé sans coupure : image n = fin du clip n-1 = début du clip n,
  donc on retire la 1re image de chaque clip après le premier (pas d'image doublée au raccord).
- Cartes de pièce : uniquement depuis les faits du projet (jamais inventées).
- « Images non contractuelles » en permanence.
- Normes §18 : 1920×1080 (16:9) ou 1080×1920 (9:16), 24 i/s, H.264 High CRF 18, yuv420p, faststart.
- Musique : piste sous licence uniquement. Aucune piste → export sans musique, et on le dit.
- Placeholders [ ] dans les textes affichés → export bloqué.
"""

from __future__ import annotations

import os
import re
import subprocess
import unicodedata

from .errors import Blocked

FONT = os.environ.get("STUDIO_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
SIZES = {"16:9": (1920, 1080), "9:16": (1080, 1920)}
PLACEHOLDER = re.compile(r"\[[^\]]*\]")
CARD_SECONDS = 3.0


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").upper() or "X"


def parse_facts(faits: str) -> dict[str, str]:
    """« Séjour : 32 m² » → {"séjour": "Séjour · 32 m²"}. Seules les lignes « nom : valeur » comptent."""
    out: dict[str, str] = {}
    for line in (faits or "").splitlines():
        if ":" not in line:
            continue
        k, v = (x.strip(" -•\t") for x in line.split(":", 1))
        if k and v:
            out[k.lower()] = f"{k} · {v}"
    return out


def card_for(scene: str, facts: dict[str, str]) -> str:
    """Carte d'une pièce : le fait correspondant s'il existe, sinon le seul nom de la pièce."""
    s = (scene or "").strip()
    if not s:
        return ""
    low = s.lower()
    for k, v in facts.items():
        if k == low or k in low or low in k:
            return v
    return s


def probe_duration(path: str) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True,
    )
    return float(r.stdout.strip())


def assemble(clips: list[str], cards: list[str], out: str, aspect: str, work: str, log=print) -> dict:
    """clips[i] = clip i ; cards[i] = texte à afficher au début du clip i ('' = aucun)."""
    w, h = SIZES[aspect]
    fs_card, fs_legal = (64, 26) if aspect == "16:9" else (72, 30)
    inputs, chains, t, overlays = [], [], 0.0, []
    for i, c in enumerate(clips):
        inputs += ["-i", c]
        trim = "trim=start_frame=1," if i else ""
        chains.append(
            f"[{i}:v]{trim}setpts=PTS-STARTPTS,fps=24,scale={w}:{h}:force_original_aspect_ratio=increase,"
            f"crop={w}:{h},setsar=1,format=yuv420p[v{i}]"
        )
        if cards[i]:
            p = os.path.join(work, f"card_{i:02d}.txt")
            open(p, "w", encoding="utf-8").write(cards[i])
            overlays.append((p, t, t + CARD_SECONDS))
        t += probe_duration(c) - (1 / 24 if i else 0)
    legal = os.path.join(work, "legal.txt")
    open(legal, "w", encoding="utf-8").write("Images non contractuelles")

    graph = ";".join(chains) + ";" + "".join(f"[v{i}]" for i in range(len(clips))) + f"concat=n={len(clips)}:v=1:a=0[cat]"
    last = "cat"
    for k, (p, a, b) in enumerate(overlays):
        fade = f"alpha='if(lt(t,{a}+0.4),(t-{a})/0.4,if(gt(t,{b}-0.4),({b}-t)/0.4,1))'"
        graph += (
            f";[{last}]drawtext=fontfile={FONT}:textfile={p}:fontsize={fs_card}:fontcolor=white:{fade}"
            f":shadowcolor=black@0.6:shadowx=2:shadowy=2:x=w*0.06:y=h*0.84-th:enable='between(t,{a},{b})'[c{k}]"
        )
        last = f"c{k}"
    graph += (
        f";[{last}]drawtext=fontfile={FONT}:textfile={legal}:fontsize={fs_legal}:fontcolor=white@0.75"
        f":shadowcolor=black@0.5:shadowx=1:shadowy=1:x=w-tw-w*0.03:y=h-th-h*0.03[out]"
    )
    cmd = ["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", graph, "-map", "[out]", "-an",
           "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
           "-r", "24", "-movflags", "+faststart", out]
    log(f"Montage : {len(clips)} clips, {len(overlays)} cartes, {w}×{h}.")
    subprocess.run(cmd, check=True)

    sheet = os.path.splitext(out)[0] + "_planche.jpg"
    dur = probe_duration(out)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", out, "-vf",
         f"fps={12 / max(dur, 1):.4f},scale=480:-2,tile=4x3:padding=6:color=black", "-frames:v", "1", sheet],
        check=True,
    )
    return {"duration": round(dur, 2), "contact_sheet": sheet}


def handle(db, job, work: str) -> dict:
    pid = job.row["project_id"]
    rows = db.select("projects", f"id=eq.{pid}&select=*,client:clients(nom)")
    if not rows:
        raise Blocked("Projet introuvable.")
    p = rows[0]
    shots = db.select("shots", f"project_id=eq.{pid}&select=*&order=n")
    if len(shots) < 2:
        raise Blocked("Pas assez de plans pour un walkthrough.")
    clip_shots = shots[:-1]  # N images → N-1 clips
    missing = [s["n"] for s in clip_shots if not s.get("clip_path")]
    if missing:
        raise Blocked(f"Clips manquants pour les plans {', '.join(map(str, missing))}.")

    facts = parse_facts(p.get("faits") or "")
    cards, prev = [], None
    for s in clip_shots:
        scene = (s.get("scene") or "").strip()
        cards.append(card_for(scene, facts) if scene and scene != prev else "")
        prev = scene or prev
    bad = [c for c in cards if PLACEHOLDER.search(c)]
    if bad or PLACEHOLDER.search(p.get("nom") or ""):
        raise Blocked("Placeholder [ ] dans un texte affiché : complète les faits avant l'export. " + "; ".join(bad))

    clips = []
    for s in clip_shots:
        local = os.path.join(work, f"clip_{s['n']:02d}.mp4")
        clips.append(db.download(s["clip_path"], local))
    job.log(f"{len(clips)} clips téléchargés.")

    aspect = p.get("format") or "16:9"
    client = (p.get("client") or {}).get("nom") or "CLIENT"
    m = re.search(r"_v(\d+)_", p.get("final_name") or "")
    version = int(m.group(1)) + 1 if m else 1
    name = f"{slug(client)}_{slug(p['nom'])}_{slug(p.get('preset') or 'P')}_v{version:02d}_{aspect.replace(':', 'x')}.mp4"
    out = os.path.join(work, name)
    info = assemble(clips, cards, out, aspect, work, job.log)
    job.log("Export sans musique : aucune piste sous licence fournie.")

    prefix = f"projects/{pid}/final"
    path = db.upload(f"{prefix}/{name}", out)
    sheet = db.upload(f"{prefix}/{os.path.basename(info['contact_sheet'])}", info["contact_sheet"])
    db.update("projects", f"id=eq.{pid}", {"final_path": path, "final_name": name})
    job.log(f"Film : {name} ({info['duration']} s). Vérificateur §19 : attend la clé Claude.")
    return {"final_path": path, "final_name": name, "contact_sheet": sheet, "duration": info["duration"], "music": False}
