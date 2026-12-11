"""Prompts depuis la bibliothèque §8 (reference/library_seed.json). Aucun fait inventé : ce qui manque est omis, jamais deviné."""

from __future__ import annotations

NEVER = "warped lines · extra openings · text · logos · people · plastic look · morphing"


def image_prompt(project: dict, shot: dict, aspect: str) -> str:
    fin = (project.get("finitions") or "").strip()
    parts = [
        "ANCHOR     Authentic live-action cinematic architectural film still.",
        f"ROOM       {shot.get('scene') or 'interior'}",
        "SPACE      keep the exact geometry, openings and proportions of reference image 1 (3D render). Do not add or remove any opening.",
        f"MATERIALS  {fin}" if fin else "MATERIALS  as shown in the reference images",
        f"LOOK       {project.get('look')}" if project.get("look") else "LOOK       soft natural daylight, same light in every room of the apartment",
        "CAMERA     eye-level 1.6 m, 24 mm, verticals vertical, position and framing identical to reference image 1",
        f"FORMAT     {aspect}",
        f"NEGATIVE   {NEVER}",
    ]
    return "\n".join(parts)


def clip_prompt(shot: dict, seconds: int, aspect: str) -> str:
    return "\n".join([
        f"[SHOT {shot['n']}]  {aspect} · {seconds} s · start = approved still n°{shot['n']}, end = approved still n°{shot['n'] + 1}",
        f"MOTION      {shot.get('move') or 'slow continuous forward dolly'} — one single continuous camera move, same speed throughout.",
        "CONTINUITY  same room, same light, same materials from the first to the last frame; the architecture never changes.",
        "NEGATIVE    morphing architecture · new objects · warped lines · flicker · people · text",
    ])
