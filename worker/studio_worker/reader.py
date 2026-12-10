"""
Lecture du plan (AV-WF-01 §9.1) par deux lecteurs Claude indépendants, comparaison,
puis arbitre en cas d'écart. Sortie : fiche d'extraction (texte) + spec au format F3_A.

Règle §1.3 / CLAUDE.md §2.5 : une cote illisible reste « illisible » (null), jamais estimée.
Une spec avec une cote nulle ne peut pas être construite : le job s'arrête et le dit.
"""

from __future__ import annotations

import base64
import json
import os

MODEL = "claude-opus-5-5"

ROOM = {
    "type": "object",
    "properties": {
        "name": {"type": "string", "description": "identifiant court sans accent : sejour, cuisine, sdb, couloir, chambre_1, entree…"},
        "label": {"type": "string", "description": "nom exact imprimé sur le plan"},
        "surface_plan": {"type": ["number", "null"], "description": "surface imprimée sur le plan en m², null si absente ou illisible"},
        "x": {"type": ["number", "null"]}, "y": {"type": ["number", "null"]},
        "w": {"type": ["number", "null"]}, "d": {"type": ["number", "null"]},
        "floor": {"type": "string", "enum": ["carrelage_sejour", "carrelage_cuisine", "carrelage_sdb", "parquet_chambre"]},
    },
    "required": ["name", "label", "surface_plan", "x", "y", "w", "d", "floor"],
    "additionalProperties": False,
}
OPENING = {
    "type": "object",
    "properties": {
        "type": {"type": "string", "enum": ["door", "window"]},
        "axis": {"type": "string", "enum": ["x", "y"]},
        "coord": {"type": ["number", "null"]}, "pos": {"type": ["number", "null"]},
        "w": {"type": ["number", "null"]}, "h": {"type": ["number", "null"]}, "sill": {"type": ["number", "null"]},
        "faces": {"type": "string", "description": "ce que l'ouverture regarde (rue, jardin, couloir…) ou « non indiqué »"},
    },
    "required": ["type", "axis", "coord", "pos", "w", "h", "sill", "faces"],
    "additionalProperties": False,
}
FURN = {
    "type": "object",
    "properties": {
        "name": {"type": "string"}, "x": {"type": "number"}, "y": {"type": "number"}, "w": {"type": "number"},
        "d": {"type": "number"}, "z": {"type": "number"}, "h": {"type": "number"},
        "material": {"type": "string", "enum": ["blanc_meuble", "bois_fonce", "tissu_gris", "plan_granit", "inox", "tapis_beige", "linge_creme"]},
    },
    "required": ["name", "x", "y", "w", "d", "z", "h", "material"],
    "additionalProperties": False,
}
WAYPOINT = {
    "type": "object",
    "properties": {"x": {"type": "number"}, "y": {"type": "number"}, "yaw": {"type": "number"}, "note": {"type": "string"}},
    "required": ["x", "y", "yaw", "note"],
    "additionalProperties": False,
}
SCHEMA = {
    "type": "object",
    "properties": {
        "sheet": {"type": "string", "description": "Fiche d'extraction §9.1 : niveaux, hauteurs, pièces, ouvertures, éléments fixes, orientation, matériaux écrits, plan caméra"},
        "wall_height": {"type": ["number", "null"]},
        "rooms": {"type": "array", "items": ROOM},
        "openings": {"type": "array", "items": OPENING},
        "furniture": {"type": "array", "items": FURN},
        "waypoints": {"type": "array", "items": WAYPOINT},
        "unreadable": {"type": "array", "items": {"type": "string"}, "description": "chaque cote ou information illisible"},
    },
    "required": ["sheet", "wall_height", "rooms", "openings", "furniture", "waypoints", "unreadable"],
    "additionalProperties": False,
}

RULES = """Tu lis un plan d'appartement pour construire un modèle 3D aux cotes exactes (AV-WF-01 §9.1 et §16.2).

Repère : mètres, origine en bas à gauche du plan, x vers la droite, y vers le haut. Les pièces sont des rectangles (x, y = coin bas-gauche ; w = largeur sur x ; d = profondeur sur y), jointives, murs sur leurs bords.
Ouvertures : axis "x" = mur vertical sur le plan (x = coord, centre de l'ouverture en y = pos) ; axis "y" = mur horizontal (y = coord, centre en x = pos). w = largeur, h = hauteur, sill = allège (0 pour une porte).
Règle absolue : une cote que tu ne lis pas clairement vaut null et va dans "unreadable". Tu n'estimes jamais une cote, une surface ou un nom. Les noms de pièces sont ceux imprimés.
Meubles : seulement les éléments fixes dessinés (cuisine, sanitaires, placards) et le mobilier dessiné ; hauteurs standard autorisées (plan de travail 0,90 m).
Trajet caméra (walkthrough) : ordre de visite d'un acheteur (entrée → séjour → cuisine → circulation → chambres → salle de bain → terrasse). 8 à 14 points à 1,5 m de haut, 2 à 3 m entre voisins, rotation ≤ 45° entre voisins, passage au centre des portes, jamais à moins de 0,35 m d'un mur ou d'un meuble, deux voisins voient un espace commun. yaw en degrés : 0 = regard vers +y, 90 = regard vers −x, −90 = regard vers +x.
Matériaux : choisis le sol de chaque pièce d'après les finitions données."""


def _client():
    import anthropic

    return anthropic.Anthropic()


def _plan_block(data: bytes, mime: str):
    b64 = base64.standard_b64encode(data).decode()
    if mime == "application/pdf":
        return {"type": "document", "source": {"type": "base64", "media_type": mime, "data": b64}}
    return {"type": "image", "source": {"type": "base64", "media_type": mime, "data": b64}}


def _ask(content: list, log) -> dict:
    client = _client()
    with client.beta.messages.stream(
        model=MODEL,
        max_tokens=64000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        thinking={"type": "adaptive"},
        output_config={"effort": "high", "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{"role": "user", "content": content}],
    ) as stream:
        msg = stream.get_final_message()
    if msg.stop_reason == "refusal":
        raise RuntimeError("Lecture du plan refusée par le modèle.")
    if msg.stop_reason == "max_tokens":
        raise RuntimeError("Lecture du plan trop longue (coupée).")
    text = next(b.text for b in msg.content if b.type == "text")
    log(f"Lecture : {msg.usage.input_tokens} tokens lus, {msg.usage.output_tokens} écrits.")
    return json.loads(text)


def compare(a: dict, b: dict) -> list[str]:
    diffs = []
    rb = {r["name"]: r for r in b["rooms"]}
    names_a = {r["name"] for r in a["rooms"]}
    for n in sorted(names_a ^ set(rb)):
        diffs.append(f"pièce « {n} » vue par un seul lecteur")
    for r in a["rooms"]:
        o = rb.get(r["name"])
        if not o:
            continue
        for k in ("x", "y", "w", "d"):
            va, vb = r[k], o[k]
            if va is None or vb is None or abs(va - vb) > 0.01:
                diffs.append(f"{r['label']} : {k} = {va} / {vb}")
    if len(a["openings"]) != len(b["openings"]):
        diffs.append(f"ouvertures : {len(a['openings'])} / {len(b['openings'])}")
    return diffs


def read_plan(plan: bytes, mime: str, finitions: str, faits: str, log=print) -> tuple[str, dict]:
    """Renvoie (fiche §9.1, spec F3_A). Lève RuntimeError si une cote reste illisible."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise PermissionError("Lecture du plan : clé Anthropic absente du worker.")
    ctx = f"Finitions écrites par Abderafie :\n{finitions or '(aucune)'}\n\nFaits connus :\n{faits or '(aucun)'}"
    blk = _plan_block(plan, mime)
    log("Lecteur 1 : lecture par les cotes…")
    a = _ask([blk, {"type": "text", "text": RULES + "\n\nMéthode : relève d'abord toutes les cotes du plan, puis place les pièces.\n\n" + ctx}], log)
    log("Lecteur 2 : lecture pièce par pièce…")
    b = _ask([blk, {"type": "text", "text": RULES + "\n\nMéthode : parcours le plan pièce par pièce, dans le sens de la visite.\n\n" + ctx}], log)
    diffs = compare(a, b)
    final = a
    if diffs:
        log(f"Comparaison : {len(diffs)} écart(s) → arbitre.")
        for d in diffs[:12]:
            log("  ≠ " + d)
        final = _ask([
            blk,
            {"type": "text", "text": RULES + "\n\nDeux lecteurs indépendants ont lu ce plan. Relis à pleine résolution chaque point en désaccord et rends la lecture finale. "
             "Si une cote reste illisible, null.\n\nÉcarts :\n- " + "\n- ".join(diffs)
             + "\n\nLecteur 1 :\n" + json.dumps(a, ensure_ascii=False) + "\n\nLecteur 2 :\n" + json.dumps(b, ensure_ascii=False) + "\n\n" + ctx},
        ], log)
    else:
        log("Comparaison : les deux lectures concordent.")

    missing = list(final["unreadable"])
    for r in final["rooms"]:
        for k in ("x", "y", "w", "d"):
            if r[k] is None:
                missing.append(f"{r['label']} : {k}")
    for i, op in enumerate(final["openings"], start=1):
        for k in ("coord", "pos", "w", "h", "sill"):
            if op[k] is None:
                missing.append(f"ouverture {i} : {k}")
    if final["wall_height"] is None:
        missing.append("hauteur sous plafond")
    if missing:
        raise ValueError("Cotes illisibles (jamais estimées) : " + " ; ".join(missing[:20]))

    from .defaults import base_spec

    spec = base_spec()
    spec["wall_height"] = final["wall_height"]
    spec["rooms"] = [{k: r[k] for k in ("name", "label", "x", "y", "w", "d", "floor")} | {"light_energy": 18.0} for r in final["rooms"]]
    spec["openings"] = [{k: op[k] for k in ("type", "axis", "coord", "pos", "w", "h", "sill")} for op in final["openings"]]
    spec["furniture"] = final["furniture"]
    spec["walkthrough"] = {"clip_seconds": 5, "waypoints": final["waypoints"]}
    return final["sheet"], spec
