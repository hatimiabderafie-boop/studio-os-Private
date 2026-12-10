"""
Correction automatique du trajet (AV-WF-01 §16.2, « corriger et relancer, 3 boucles max »).

Corrections déterministes, sans IA :
1. point trop près d'un mur ou d'un meuble → poussé à 0,40 m ;
2. deux points voisins dans deux pièces sans porte franchie → passage par la porte
   (point avant, point après, au centre de la porte) ;
3. rotation > 45° entre voisins → points intermédiaires (rotation répartie).
"""

from __future__ import annotations

import math
from collections import deque

from . import geometry as g

PUSH_TO = 0.40
DOOR_OFFSET = 0.70


def yaw_towards(dx: float, dy: float) -> float:
    return math.degrees(math.atan2(-dx, dy))


def _nearest_obstacle(spec, x, y):
    """(distance, point le plus proche sur l'obstacle)."""
    t = spec.get("wall_thickness", 0.1)
    best = (9.0, None)
    for axis, coord, s, e in g.solid_wall_pieces(spec):
        if axis == "x":
            cy = min(max(y, s), e)
            cx = coord + math.copysign(t / 2, x - coord)
        else:
            cx = min(max(x, s), e)
            cy = coord + math.copysign(t / 2, y - coord)
        d = math.dist((x, y), (cx, cy))
        if d < best[0]:
            best = (d, (cx, cy))
    for f in g.furniture_obstacles(spec):
        cx = min(max(x, f["x"]), f["x"] + f["w"])
        cy = min(max(y, f["y"]), f["y"] + f["d"])
        d = math.dist((x, y), (cx, cy))
        if d < best[0]:
            best = (d, (cx, cy))
    return best


def nudge(spec, p: dict) -> dict:
    x, y = p["x"], p["y"]
    room = g.room_at(spec, x, y)
    for _ in range(12):
        d, c = _nearest_obstacle(spec, x, y)
        if c is None or d >= g.MIN_CLEAR:
            break
        if d < 1e-6:  # dans l'obstacle : on recule vers le centre de la pièce
            if not room:
                break
            vx, vy = room["x"] + room["w"] / 2 - x, room["y"] + room["d"] / 2 - y
        else:
            vx, vy = x - c[0], y - c[1]
        n = math.hypot(vx, vy) or 1.0
        step = PUSH_TO - d if d > 1e-6 else 0.1
        x, y = x + vx / n * step, y + vy / n * step
    q = dict(p)
    q["x"], q["y"] = round(x, 3), round(y, 3)
    return q


def _door_between(spec, ra, rb):
    for op in spec.get("openings", []):
        if op["type"] != "door":
            continue
        c = (op["pos"], op["coord"]) if op["axis"] == "y" else (op["coord"], op["pos"])
        e = 0.05
        if op["axis"] == "y":
            sides = (g.room_at(spec, c[0], c[1] - e), g.room_at(spec, c[0], c[1] + e))
        else:
            sides = (g.room_at(spec, c[0] - e, c[1]), g.room_at(spec, c[0] + e, c[1]))
        if {id(s) for s in sides if s} == {id(ra), id(rb)}:
            return op, c
    return None


def room_route(spec, ra, rb):
    """Liste de portes (op, centre) pour aller de ra à rb, plus court en nombre de portes."""
    rooms = spec["rooms"]
    prev = {id(ra): None}
    q = deque([ra])
    while q:
        r = q.popleft()
        if r is rb:
            break
        for other in rooms:
            if id(other) in prev:
                continue
            d = _door_between(spec, r, other)
            if d:
                prev[id(other)] = (r, d)
                q.append(other)
    if id(rb) not in prev:
        return None
    route = []
    cur = rb
    while prev[id(cur)] is not None:
        r, d = prev[id(cur)]
        route.append((r, cur, d))
        cur = r
    return list(reversed(route))


def _direct_ok(spec, a, b):
    for axis, coord, pos in g._crossings(spec, a["x"], a["y"], b["x"], b["y"]):
        if not any(abs(pos - op["pos"]) <= op["w"] / 2 - g.DOOR_JAMB_MIN for op in g.openings_on(spec, axis, coord, "door")):
            return False
    return True


def through_doors(spec, pts):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        ra, rb = g.room_at(spec, a["x"], a["y"]), g.room_at(spec, b["x"], b["y"])
        if ra and rb and ra is not rb and not _direct_ok(spec, a, b):
            route = room_route(spec, ra, rb)
            for frm, to, (op, c) in route or []:
                # normale de la porte, orientée de frm vers to
                if op["axis"] == "y":
                    nx, ny = 0.0, (1.0 if to["y"] >= op["coord"] - 1e-6 else -1.0)
                else:
                    nx, ny = (1.0 if to["x"] >= op["coord"] - 1e-6 else -1.0), 0.0
                yaw = yaw_towards(nx, ny)
                out.append({"x": round(c[0] - nx * DOOR_OFFSET, 3), "y": round(c[1] - ny * DOOR_OFFSET, 3), "yaw": round(yaw, 1),
                            "note": f"approche de la porte vers {g.room_label(to)}"})
                out.append({"x": round(c[0] + nx * DOOR_OFFSET, 3), "y": round(c[1] + ny * DOOR_OFFSET, 3), "yaw": round(yaw, 1),
                            "note": f"entrée dans {g.room_label(to)}"})
        out.append(b)
    return out


def split_turns(pts):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        turn = g.norm_angle(b["yaw"] - a["yaw"])
        k = math.ceil(abs(turn) / 40.0)
        for i in range(1, k):
            f = i / k
            out.append({
                "x": round(a["x"] + (b["x"] - a["x"]) * f, 3),
                "y": round(a["y"] + (b["y"] - a["y"]) * f, 3),
                "yaw": round(a["yaw"] + turn * f, 1),
                "note": "rotation intermédiaire",
            })
        out.append(b)
    return out


def repair(spec: dict, max_loops: int = 3):
    """Renvoie (spec corrigée, rapport, liste des corrections faites)."""
    fixes: list[str] = []
    for loop in range(max_loops + 1):
        segs = g.build_segments(spec)
        report = g.check(spec, segs)
        if report["verdict"] == "OK" or loop == max_loops:
            return spec, segs, report, fixes
        pts = spec["walkthrough"]["waypoints"]
        before = len(pts)
        pts = [nudge(spec, p) for p in pts]
        pts = through_doors(spec, pts)
        pts = [nudge(spec, p) for p in pts]
        pts = split_turns(pts)
        spec = {**spec, "walkthrough": {**spec["walkthrough"], "waypoints": pts}}
        fixes.append(f"Boucle {loop + 1} : {before} → {len(pts)} points (murs, portes, rotations corrigés).")
    return spec, segs, report, fixes
