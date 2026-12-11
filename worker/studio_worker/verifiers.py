"""
Vérificateurs (CLAUDE.md §6) : un appel Claude séparé, qui n'a pas produit l'élément contrôlé,
rend un verdict structuré OK / À REFAIRE + cause. Modèle : Sonnet 5.5 par défaut (CLAUDE_VERIFIER_MODEL pour changer).
Sans ANTHROPIC_API_KEY, le job s'arrête en « bloqué » : jamais de validation silencieuse.
"""

from __future__ import annotations

import base64
import json
import os

VERIFIER_MODEL = os.environ.get("CLAUDE_VERIFIER_MODEL", "claude-sonnet-5-5")

VERDICT = {
    "type": "object",
    "properties": {
        "verdict": {"type": "string", "enum": ["OK", "À REFAIRE"]},
        "score": {"type": "integer", "description": "0 à 10, 10 = parfait"},
        "cause": {"type": "string", "description": "si À REFAIRE : le défaut précis et ce qu'il faut corriger ; sinon vide"},
    },
    "required": ["verdict", "score", "cause"],
    "additionalProperties": False,
}

IMAGE_RULES = (
    "Tu contrôles une IMAGE réaliste d'intérieur générée à partir d'un rendu 3D de référence (image 1 = rendu 3D, image 2 = image à contrôler). "
    "Critères : 1) la géométrie est identique au rendu (murs, ouvertures, portes, fenêtres, proportions, position des meubles fixes) ; "
    "2) les finitions demandées sont respectées ; 3) pas de texte, logo, déformation, objet inventé, ouverture en plus ; "
    "4) réalisme photographique (lumière cohérente, pas d'aspect plastique). "
    "Si une image voisine est fournie (image 3), la lumière et les matériaux doivent raccorder. Sois strict : au moindre défaut visible, À REFAIRE."
)
CLIP_RULES = (
    "Tu contrôles un CLIP vidéo généré. Images 1-4 = aperçu 3D du mouvement voulu (début → fin) ; images 5-8 = le clip, aux mêmes instants. "
    "Critères : 1) le mouvement de caméra suit l'aperçu (direction, amplitude) ; 2) l'architecture ne change pas (pas de morphing, murs, portes) ; "
    "3) pas de saut, flicker, objet qui apparaît ou disparaît ; 4) la première et la dernière image correspondent aux images approuvées fournies. "
    "Sois strict : au moindre défaut visible, À REFAIRE."
)


def _img(data: bytes, mime="image/png"):
    return {"type": "image", "source": {"type": "base64", "media_type": mime, "data": base64.standard_b64encode(data).decode()}}


def _call(rules: str, text: str, images: list[bytes], log) -> dict:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise PermissionError("Clé Anthropic absente du worker (ANTHROPIC_API_KEY).")
    import anthropic

    client = anthropic.Anthropic()
    content = [_img(b) for b in images] + [{"type": "text", "text": text}]
    msg = client.messages.create(
        model=VERIFIER_MODEL,
        max_tokens=2000,
        system=rules,
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": VERDICT}},
        messages=[{"role": "user", "content": content}],
    )
    if msg.stop_reason == "refusal":
        raise RuntimeError("Vérificateur refusé par le modèle.")
    out = json.loads(next(b.text for b in msg.content if b.type == "text"))
    log(f"Vérificateur : {out['verdict']} ({out['score']}/10) {out['cause'][:120]}")
    return out


def verify_image(render: bytes, image: bytes, finitions: str, neighbor: bytes | None, log) -> dict:
    imgs = [render, image] + ([neighbor] if neighbor else [])
    return _call(IMAGE_RULES, f"Finitions demandées : {finitions or '(non précisées)'}", imgs, log)


def verify_clip(preview_frames: list[bytes], clip_frames: list[bytes], note: str, log) -> dict:
    return _call(CLIP_RULES, f"Mouvement voulu : {note or '(non précisé)'}", preview_frames + clip_frames, log)
