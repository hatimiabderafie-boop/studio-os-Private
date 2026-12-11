"""
Modèles de génération et échelle de repli (décision d'Abderafie, 11/12/2026) :
Kling 3.0 → Kling 4.0 → Veo 3.1 Fast → Seedance 2.5. Chaque clip commence par le moins cher ;
si le vérificateur dit « À REFAIRE », on passe au palier du dessus.

Prix relevés par Abderafie sur l'interface Higgsfield le 11/12/2026 (clip 5 s, 1080p, sans audio).
Ce sont des références : avant chaque appel payant, `provider.estimate_*` fait foi (CLAUDE.md §2.2).
"""

from __future__ import annotations

LADDER = ["kling_3", "kling_4", "veo_31_fast", "seedance_25"]

# (modèle, résolution) -> crédits pour un clip de la durée standard du modèle
CLIP_PRICE = {
    ("kling_3", "1080p"): 8.75,
    ("kling_4", "720p"): 12.5,
    ("kling_4", "1080p"): 18.75,
    ("veo_31_fast", "1080p"): 16.0,   # 4 s
    ("seedance_25", "720p"): 35.0,    # prix CLAUDE.md §6
}
IMAGE_PRICE = {("seedream", "1K"): 1.0, ("seedream", "2K"): 1.5}

# shots.method n'accepte que 'A' / 'B' : A = famille Kling (video-edit), B = les autres
METHOD = {"kling_3": "A", "kling_4": "A", "veo_31_fast": "B", "seedance_25": "B"}


def clip_price(model: str, res: str) -> float | None:
    """Prix de référence, ou None s'il n'a jamais été relevé (il faut alors l'estimation du fournisseur)."""
    return CLIP_PRICE.get((model, res))


def next_rung(model: str | None) -> str | None:
    if model is None:
        return LADDER[0]
    i = LADDER.index(model)
    return LADDER[i + 1] if i + 1 < len(LADDER) else None
