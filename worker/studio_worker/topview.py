"""Vue de dessus : pièces, murs, portes, fenêtres, meubles, trajet, points numérotés et direction du regard."""

from __future__ import annotations

import math

from PIL import Image, ImageDraw, ImageFont

from . import geometry as g

BG = (9, 9, 11)
ROOM = (28, 28, 33)
WALL = (237, 237, 239)
WINDOW = (122, 162, 255)
DOOR = (95, 95, 106)
FURN = (51, 51, 59)
PATH = (61, 107, 255)
TXT = (143, 143, 153)
BAD = (248, 113, 113)


def _font(size):
    for name in ("DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def render_topview(spec: dict, segs: list, out_path: str, report: dict | None = None, width: int = 1600):
    rooms = spec["rooms"]
    minx = min(r["x"] for r in rooms)
    miny = min(r["y"] for r in rooms)
    maxx = max(r["x"] + r["w"] for r in rooms)
    maxy = max(r["y"] + r["d"] for r in rooms)
    pad = 0.8
    scale = (width - 2 * 40) / (maxx - minx + 2 * pad)
    height = int((maxy - miny + 2 * pad) * scale + 80)
    img = Image.new("RGB", (width, height), BG)
    d = ImageDraw.Draw(img)

    def P(x, y):  # plan → pixels (y vers le haut sur le plan)
        return (40 + (x - minx + pad) * scale, height - 40 - (y - miny + pad) * scale)

    f_room, f_num, f_small = _font(int(scale * 0.22)), _font(int(scale * 0.2)), _font(18)

    for r in rooms:
        a, b = P(r["x"], r["y"] + r["d"]), P(r["x"] + r["w"], r["y"])
        d.rectangle([a, b], fill=ROOM)
    for f in spec.get("furniture", []):
        if f.get("h", 0) < 0.05:
            continue
        a, b = P(f["x"], f["y"] + f["d"]), P(f["x"] + f["w"], f["y"])
        d.rectangle([a, b], fill=FURN)
    for r in rooms:
        cx, cy = P(r["x"] + r["w"] / 2, r["y"] + r["d"] / 2)
        surface = r["w"] * r["d"]
        label = f"{g.room_label(r)}\n{surface:.1f} m²".replace(".", ",")
        d.multiline_text((cx, cy), label, fill=TXT, font=f_room, anchor="mm", align="center")

    t = spec.get("wall_thickness", 0.1)
    lw = max(3, int(t * scale))
    for axis, coord, s, e in g.derive_wall_lines(rooms):
        a = P(coord, s) if axis == "x" else P(s, coord)
        b = P(coord, e) if axis == "x" else P(e, coord)
        d.line([a, b], fill=WALL, width=lw)
    for op in spec.get("openings", []):
        s, e = op["pos"] - op["w"] / 2, op["pos"] + op["w"] / 2
        a = P(op["coord"], s) if op["axis"] == "x" else P(s, op["coord"])
        b = P(op["coord"], e) if op["axis"] == "x" else P(e, op["coord"])
        d.line([a, b], fill=BG, width=lw + 2)
        d.line([a, b], fill=WINDOW if op["type"] == "window" else DOOR, width=max(2, lw // 2))

    # trajet
    for seg in segs:
        pts = [P(x, y) for x, y, _ in seg.frames]
        d.line(pts, fill=PATH, width=4, joint="curve")
    wps = (spec.get("walkthrough") or {}).get("waypoints") or []
    rad = max(14, int(scale * 0.16))
    for i, w in enumerate(wps, start=1):
        x, y = P(w["x"], w["y"])
        yaw = math.radians(w["yaw"])
        dx, dy = -math.sin(yaw), math.cos(yaw)
        L = scale * 0.55
        d.line([(x, y), (x + dx * L, y - dy * L)], fill=PATH, width=3)
        d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=PATH, outline=WALL, width=2)
        d.text((x, y), str(i), fill=(255, 255, 255), font=f_num, anchor="mm")

    if report:
        ok = report.get("verdict") == "OK"
        txt = f"Vérificateur : {report.get('verdict')}  ·  {report.get('walls_crossed', 0)} mur traversé  ·  {report.get('points')} points  ·  {report.get('seconds_total', 0):.0f} s"
        d.text((40, 20), txt, fill=(74, 222, 128) if ok else BAD, font=f_small)
    d.text((width - 40, height - 18), "1 m", fill=TXT, font=f_small, anchor="rm")
    d.line([(width - 40 - scale, height - 30), (width - 40, height - 30)], fill=TXT, width=2)
    img.save(out_path, optimize=True)
    return out_path
