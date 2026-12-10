"""
Géométrie du trajet caméra (sans Blender) : murs, portes, échantillonnage du
trajet à vitesse constante, vérificateur déterministe (CLAUDE.md §6, AV-WF-01 §16.2)
et description chiffrée de chaque segment.

Conventions (identiques à archgen.py) :
- plan en mètres, x vers la droite, y vers le haut (vue de dessus) ;
- yaw en degrés ; direction du regard = (-sin yaw, cos yaw) ; yaw qui augmente = tourne à gauche.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

CAM_Z = 1.5            # hauteur caméra (m)
MIN_CLEAR = 0.35       # distance mini à un mur ou un meuble (m)
DOOR_JAMB_MIN = 0.20   # distance mini au montant d'une porte (m)
DOOR_ZONE = 0.60       # autour d'une porte, la règle des 0,35 m est remplacée par celle du montant
MAX_STEP = 3.0         # déplacement maxi entre deux points voisins (m)
MAX_TURN = 45.0        # rotation maxi entre deux points voisins (°)
MAX_SPEED = 0.8        # vitesse maxi (m/s)
FPS = 24

ROOM_LABELS = {
    "sejour": "séjour", "salon": "salon", "cuisine": "cuisine", "sdb": "salle de bain",
    "salle_de_bain": "salle de bain", "wc": "WC", "couloir": "couloir", "hall": "hall",
    "entree": "entrée", "terrasse": "terrasse", "balcon": "balcon", "buanderie": "buanderie",
    "dressing": "dressing", "chambre": "chambre", "suite": "suite parentale",
}


def room_label(room: dict) -> str:
    if room.get("label"):
        return room["label"]
    name = room["name"].lower()
    base, _, num = name.partition("_")
    lab = ROOM_LABELS.get(name) or ROOM_LABELS.get(base) or name.replace("_", " ")
    return f"{lab} {num}" if num.isdigit() and lab == ROOM_LABELS.get(base) else lab


def fmt_m(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".").replace(".", ",") + " m"


def norm_angle(a: float) -> float:
    return (a + 180.0) % 360.0 - 180.0


# ---------------------------------------------------------------------------
# Murs et ouvertures
# ---------------------------------------------------------------------------

def derive_wall_lines(rooms):
    """Même algorithme que archgen.derive_wall_lines : (axis, coord, start, end)."""
    segs: dict[tuple[str, float], list[tuple[float, float]]] = {}
    for r in rooms:
        x0, y0 = r["x"], r["y"]
        x1, y1 = x0 + r["w"], y0 + r["d"]
        for cx in (x0, x1):
            segs.setdefault(("x", round(cx, 3)), []).append((y0, y1))
        for cy in (y0, y1):
            segs.setdefault(("y", round(cy, 3)), []).append((x0, x1))
    walls = []
    for (axis, coord), intervals in segs.items():
        intervals.sort()
        merged: list[list[float]] = []
        for s, e in intervals:
            if merged and s <= merged[-1][1] + 1e-6:
                merged[-1][1] = max(merged[-1][1], e)
            else:
                merged.append([s, e])
        for s, e in merged:
            walls.append((axis, coord, s, e))
    return walls


def openings_on(spec, axis, coord, kind=None):
    out = []
    for op in spec.get("openings", []):
        if op["axis"] == axis and abs(op["coord"] - coord) < 1e-3 and (kind is None or op["type"] == kind):
            out.append(op)
    return out


def solid_wall_pieces(spec):
    """Morceaux de murs pleins (les portes sont des trous ; les fenêtres restent des murs pour le trajet)."""
    pieces = []
    for axis, coord, s, e in derive_wall_lines(spec["rooms"]):
        gaps = sorted((op["pos"] - op["w"] / 2, op["pos"] + op["w"] / 2) for op in openings_on(spec, axis, coord, "door"))
        cur = s
        for a, b in gaps:
            if b <= cur or a >= e:
                continue
            if a > cur:
                pieces.append((axis, coord, cur, a))
            cur = max(cur, b)
        if cur < e:
            pieces.append((axis, coord, cur, e))
    return pieces


def room_at(spec, x, y):
    for r in spec["rooms"]:
        if r["x"] - 1e-6 <= x <= r["x"] + r["w"] + 1e-6 and r["y"] - 1e-6 <= y <= r["y"] + r["d"] + 1e-6:
            return r
    return None


def dist_to_piece(px, py, piece, t):
    axis, coord, s, e = piece
    # le mur a une épaisseur t : on mesure jusqu'à sa face
    if axis == "x":
        dy = 0.0 if s <= py <= e else min(abs(py - s), abs(py - e))
        dx = max(0.0, abs(px - coord) - t / 2)
    else:
        dx = 0.0 if s <= px <= e else min(abs(px - s), abs(px - e))
        dy = max(0.0, abs(py - coord) - t / 2)
    return math.hypot(dx, dy)


def furniture_obstacles(spec):
    obs = []
    for f in spec.get("furniture", []):
        if f.get("h", 0) < 0.05:  # tapis : on peut marcher dessus
            continue
        if f.get("z", 0) > CAM_Z + 0.3:  # au-dessus de la caméra
            continue
        obs.append(f)
    return obs


def dist_to_box(px, py, f):
    dx = max(f["x"] - px, 0.0, px - (f["x"] + f["w"]))
    dy = max(f["y"] - py, 0.0, py - (f["y"] + f["d"]))
    return math.hypot(dx, dy)


# ---------------------------------------------------------------------------
# Trajet : Catmull-Rom centripète, vitesse constante
# ---------------------------------------------------------------------------

def _catmull(p0, p1, p2, p3, t):
    def tj(ti, a, b):
        return ti + max(math.dist(a, b), 1e-4) ** 0.5

    t0 = 0.0
    t1 = tj(t0, p0, p1)
    t2 = tj(t1, p1, p2)
    t3 = tj(t2, p2, p3)
    u = t1 + (t2 - t1) * t

    def lerp(a, b, ta, tb):
        k = (u - ta) / (tb - ta)
        return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)

    a1 = lerp(p0, p1, t0, t1)
    a2 = lerp(p1, p2, t1, t2)
    a3 = lerp(p2, p3, t2, t3)
    b1 = lerp(a1, a2, t0, t2)
    b2 = lerp(a2, a3, t1, t3)
    return lerp(b1, b2, t1, t2)


@dataclass
class Segment:
    n: int                      # segment n → n+1 (1-based, comme les shots)
    a: dict
    b: dict
    length: float
    seconds: float
    frames: list = field(default_factory=list)  # [(x, y, yaw)] à FPS
    turn: float = 0.0
    doors: list = field(default_factory=list)


def build_segments(spec) -> list[Segment]:
    wt = spec.get("walkthrough") or {}
    pts = wt.get("waypoints") or []
    base_secs = float(wt.get("clip_seconds", 5))
    if len(pts) < 2:
        return []
    xy = [(p["x"], p["y"]) for p in pts]
    segs = []
    for i in range(len(pts) - 1):
        p0 = xy[i - 1] if i > 0 else (2 * xy[0][0] - xy[1][0], 2 * xy[0][1] - xy[1][1])
        p3 = xy[i + 2] if i + 2 < len(xy) else (2 * xy[-1][0] - xy[-2][0], 2 * xy[-1][1] - xy[-2][1])
        dense = [_catmull(p0, xy[i], xy[i + 1], p3, k / 400) for k in range(401)]
        cum = [0.0]
        for k in range(1, len(dense)):
            cum.append(cum[-1] + math.dist(dense[k - 1], dense[k]))
        length = cum[-1]
        seconds = max(base_secs, math.ceil(length / MAX_SPEED))
        nfr = int(round(seconds * FPS))
        turn = norm_angle(pts[i + 1]["yaw"] - pts[i]["yaw"])
        frames = []
        j = 0
        for f in range(nfr + 1):
            target = length * f / nfr
            while j < len(cum) - 2 and cum[j + 1] < target:
                j += 1
            span = cum[j + 1] - cum[j] or 1e-9
            k = (target - cum[j]) / span
            x = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * k
            y = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * k
            frames.append((x, y, pts[i]["yaw"] + turn * f / nfr))
        segs.append(Segment(n=i + 1, a=pts[i], b=pts[i + 1], length=length, seconds=seconds, frames=frames, turn=turn))
    return segs


# ---------------------------------------------------------------------------
# Vérificateur
# ---------------------------------------------------------------------------

def _crossings(spec, x0, y0, x1, y1):
    """Murs franchis entre deux échantillons : [(axis, coord, pos)]."""
    out = []
    for axis, coord, s, e in derive_wall_lines(spec["rooms"]):
        a, b = (x0, x1) if axis == "x" else (y0, y1)
        if (a - coord) * (b - coord) < 0:
            k = (coord - a) / (b - a)
            pos = (y0 + (y1 - y0) * k) if axis == "x" else (x0 + (x1 - x0) * k)
            if s - 1e-6 <= pos <= e + 1e-6:
                out.append((axis, coord, pos))
    return out


def check(spec, segs: list[Segment]) -> dict:
    t = spec.get("wall_thickness", 0.1)
    pieces = solid_wall_pieces(spec)
    obstacles = furniture_obstacles(spec)
    errors: list[str] = []
    warnings: list[str] = []
    walls_crossed = 0
    pts = (spec.get("walkthrough") or {}).get("waypoints") or []

    if len(pts) < 2:
        return {"verdict": "À REFAIRE", "errors": ["Trajet vide : il faut au moins 2 points de passage."], "warnings": [], "walls_crossed": 0}
    if not 2 <= len(pts) <= 14:
        warnings.append(f"{len(pts)} points de passage (conseillé : 8 à 14).")

    for i, p in enumerate(pts, start=1):
        if room_at(spec, p["x"], p["y"]) is None:
            errors.append(f"Point {i} hors de l'appartement.")

    for seg in segs:
        tag = f"Segment {seg.n}→{seg.n + 1}"
        if abs(seg.turn) > MAX_TURN + 1e-6:
            errors.append(f"{tag} : rotation de {abs(seg.turn):.0f}° (maxi {MAX_TURN:.0f}°).")
        step = math.dist((seg.a["x"], seg.a["y"]), (seg.b["x"], seg.b["y"]))
        if step > MAX_STEP + 1e-6:
            warnings.append(f"{tag} : {fmt_m(step)} entre les points (conseillé ≤ 3 m), durée portée à {seg.seconds:.0f} s.")

        near_door: list[tuple[float, float]] = []
        min_wall = min_furn = 9.0
        out_of_plan = furn_hit = None
        crossed_here: set[tuple[str, float, float]] = set()
        for k in range(1, len(seg.frames)):
            x0, y0, _ = seg.frames[k - 1]
            x1, y1, _ = seg.frames[k]
            for axis, coord, pos in _crossings(spec, x0, y0, x1, y1):
                doors = [op for op in openings_on(spec, axis, coord, "door") if abs(pos - op["pos"]) <= op["w"] / 2]
                key = (axis, coord, round(pos, 2))
                if key in crossed_here:
                    continue
                crossed_here.add(key)
                if not doors:
                    walls_crossed += 1
                    errors.append(f"{tag} : traverse un mur (x={x1:.2f}, y={y1:.2f}).")
                    continue
                d = doors[0]
                off = abs(pos - d["pos"])
                jamb = d["w"] / 2 - off
                seg.doors.append({"w": d["w"], "offset": off})
                near_door.append((d["pos"], coord) if axis == "y" else (coord, d["pos"]))
                if jamb < DOOR_JAMB_MIN:
                    errors.append(f"{tag} : passe à {jamb * 100:.0f} cm du montant de la porte de {fmt_m(d['w'])} (mini {DOOR_JAMB_MIN * 100:.0f} cm).")
        for x, y, _ in seg.frames:
            if room_at(spec, x, y) is None and out_of_plan is None:
                out_of_plan = (x, y)
            in_door_zone = any(math.dist((x, y), c) < DOOR_ZONE for c in near_door)
            if not in_door_zone:
                for pc in pieces:
                    min_wall = min(min_wall, dist_to_piece(x, y, pc, t))
            for f in obstacles:
                d = dist_to_box(x, y, f)
                if d < min_furn:
                    min_furn = d
                    if d < MIN_CLEAR:
                        furn_hit = f["name"]
        if out_of_plan:
            errors.append(f"{tag} : sort de l'appartement (x={out_of_plan[0]:.2f}, y={out_of_plan[1]:.2f}).")
        if min_wall < MIN_CLEAR:
            errors.append(f"{tag} : passe à {min_wall * 100:.0f} cm d'un mur (mini {MIN_CLEAR * 100:.0f} cm).")
        if furn_hit:
            errors.append(f"{tag} : passe à {min_furn * 100:.0f} cm du meuble « {furn_hit} » (mini {MIN_CLEAR * 100:.0f} cm).")
        if seg.length / seg.seconds > MAX_SPEED + 1e-6:
            errors.append(f"{tag} : vitesse {seg.length / seg.seconds:.2f} m/s (maxi {MAX_SPEED} m/s).")

    return {
        "verdict": "OK" if not errors else "À REFAIRE",
        "errors": errors,
        "warnings": warnings,
        "walls_crossed": walls_crossed,
        "points": len(pts),
        "segments": len(segs),
        "seconds_total": sum(s.seconds for s in segs),
    }


# ---------------------------------------------------------------------------
# Description chiffrée (§6, étape f)
# ---------------------------------------------------------------------------

def describe(spec, seg: Segment) -> str:
    ra = room_at(spec, seg.a["x"], seg.a["y"])
    rb = room_at(spec, seg.b["x"], seg.b["y"])
    la = room_label(ra) if ra else "?"
    lb = room_label(rb) if rb else "?"
    where = f"dans le {la}" if ra is rb else f"du {la} vers le {lb}"
    if la.startswith(("entrée", "salle", "cuisine", "chambre", "suite", "terrasse", "buanderie")):
        where = where.replace("du ", "de la ", 1).replace("dans le ", "dans la ", 1)
    if lb.startswith(("entrée", "salle", "cuisine", "chambre", "suite", "terrasse", "buanderie")):
        where = where.replace("vers le ", "vers la ", 1)
    parts = [f"Avance de {fmt_m(seg.length)} {where}"]
    if abs(seg.turn) >= 1:
        parts.append(f"tourne de {abs(seg.turn):.0f}° {'à gauche' if seg.turn > 0 else 'à droite'}")
    else:
        parts.append("regard fixe")
    for d in seg.doors:
        c = "au centre" if d["offset"] < 0.03 else f"à {d['offset'] * 100:.0f} cm du centre"
        parts.append(f"passe la porte de {fmt_m(d['w'])} {c}")
    parts.append(f"hauteur {fmt_m(CAM_Z)}")
    parts.append(f"{seg.seconds:.0f} s")
    return ", ".join(parts) + "."
