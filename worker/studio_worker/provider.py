"""
Fournisseur de génération (Higgsfield). Interface unique, pour que le worker se teste sans dépenser.

`HiggsfieldProvider` N'EST PAS ENCORE ÉCRIT : CLAUDE.md §4 demande de vérifier la documentation
officielle (authentification, endpoints, envoi de médias, polling/webhooks, identifiants de modèles)
avant de coder, et cette documentation n'était pas joignable depuis la session de développement.
On n'invente aucun endpoint : tant que la clé ou le connecteur manque, le job s'arrête en « bloqué ».
"""

from __future__ import annotations

import os
from dataclasses import dataclass

from .errors import Blocked


@dataclass
class Result:
    data: bytes          # PNG / MP4
    remote_id: str       # identifiant côté fournisseur
    credits: float       # coût réel facturé


class Provider:
    def estimate_image(self, model: str, res: str) -> float:
        raise NotImplementedError

    def estimate_clip(self, model: str, res: str, seconds: int) -> float:
        raise NotImplementedError

    def image(self, model: str, prompt: str, refs: list[bytes], aspect: str, res: str) -> Result:
        raise NotImplementedError

    def clip(self, model: str, prompt: str, start: bytes, end: bytes, motion_ref: bytes | None,
             seconds: int, res: str, aspect: str) -> Result:
        raise NotImplementedError


class HiggsfieldProvider(Provider):
    def __init__(self):
        if not os.environ.get("HIGGSFIELD_API_KEY"):
            raise Blocked("Clé Higgsfield absente du worker (HIGGSFIELD_API_KEY). Ajoute-la dans les secrets GitHub.")
        raise Blocked(
            "Connecteur Higgsfield pas encore écrit : il faut la documentation officielle de l'API "
            "(auth, endpoints, envoi de médias, identifiants des modèles Kling 3.0/4.0, Veo 3.1 Fast, Seedance 2.5, Seedream)."
        )


def get_provider() -> Provider:
    return HiggsfieldProvider()
