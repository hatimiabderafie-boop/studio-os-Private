"""
Modèles de génération et échelle de repli (décision d'Abderafie, 11/12/2026) :
Kling 3.0 → Kling O3 (video-edit) → Seedance 2.5. Chaque clip commence par le moins cher ;
si le vérificateur dit « À REFAIRE », on passe au palier du dessus.

Prix relevés par Abderafie sur l'interface Higgsfield le 11/12/2026 (clip 5 s, 1080p, sans audio).
Ce sont des références : avant chaque appel payant, `provider.estimate_*` fait foi (CLAUDE.md §2.2).
"""

from __future__ import annotations

LADDER = ["kling_3", "kling_o3", "seedance_25"]
# Veo 3.1 Fast n'existe PAS dans l'API publique Higgsfield (doc officielle du 13/12/2026) : il est retiré de l'échelle.

# Points d'accès documentés (https://docs.higgsfield.ai) — chemin relatif à https://api.higgsfield.ai
ENDPOINT = {
    "kling_3": {"std": "kling-video/v3.0/std/image-to-video", "pro": "kling-video/v3.0/pro/image-to-video"},
    "kling_o3": "kling-video/o3/video-edit",
    "seedance_25": "bytedance/seedance-2.5/reference-to-video",
    "grok": "xai/grok-imagine-image-2.0",
    "qwen": "alibaba/qwen-image-3/edit",
}

# Prix relevés sur l'APPLICATION Higgsfield (crédits, 5 s) : repères d'affichage uniquement.
# L'API facture en DOLLARS sur un solde séparé et donne le vrai prix par POST /estimate/{endpoint} :
# le worker ne s'appuie que sur cette estimation (CLAUDE.md §2.2).
CLIP_PRICE = {
    ("kling_3", "1080p"): 8.75,
    ("kling_o3", "1080p"): 18.75,
    ("seedance_25", "720p"): 35.0,
}

# shots.method n'accepte que 'A' / 'B' : A = Kling (video-edit sur l'aperçu 3D), B = Seedance (omni_reference)
METHOD = {"kling_3": "A", "kling_o3": "A", "seedance_25": "B"}


def clip_price(model: str, res: str) -> float | None:
    """Repère d'affichage (crédits de l'application), ou None si jamais relevé."""
    return CLIP_PRICE.get((model, res))


def next_rung(model: str | None) -> str | None:
    if model is None:
        return LADDER[0]
    i = LADDER.index(model)
    return LADDER[i + 1] if i + 1 < len(LADDER) else None


# Prix réels « preflight » en CRÉDITS DU PLAN, clip de 5 s, son coupé (relevés par Abderafie le 13/12/2026).
# Mode session : le plafond d'un projet est en crédits du plan, comme dans l'application.
SESSION_PRICE = {
    "kling_3": 6.25,        # Kling v3.0 std
    "kling_o3": 5.00,       # Kling 3.0 Omni std — prix relevé pour image_reference ; video-edit à re-vérifier
    "seedance_25": 35.0,    # Seedance 2.5 720p
    "image": 0.75,          # gpt_image_2_6, une image
}
