"""Matériaux, lumière et extérieur par défaut (repris de l'exemple F3_A)."""

import copy
import json
import os

_BASE = json.load(open(os.path.join(os.path.dirname(__file__), "defaults.json"), encoding="utf-8"))


def base_spec() -> dict:
    return copy.deepcopy(_BASE)


def complete(spec: dict) -> dict:
    """Complète une spec partielle (pièces + ouvertures + trajet) avec les valeurs par défaut."""
    out = base_spec()
    out.update(spec)
    out["materials"] = {**_BASE["materials"], **spec.get("materials", {})}
    rooms = out.get("rooms", [])
    if rooms and "exterior" not in spec:
        out["exterior"] = {**_BASE["exterior"],
                           "cx": sum(r["x"] + r["w"] / 2 for r in rooms) / len(rooms),
                           "cy": sum(r["y"] + r["d"] / 2 for r in rooms) / len(rooms)}
    out.setdefault("furniture", [])
    return out
