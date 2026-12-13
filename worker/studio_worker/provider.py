"""
Fournisseur de génération : API Higgsfield, écrite d'après la documentation officielle (docs.higgsfield.ai, lue le 13/12/2026).

- Base : https://api.higgsfield.ai · en-tête `Authorization: Key <key_id>:<key_secret>` (variable HIGGSFIELD_API_KEY = "key_id:key_secret").
- Médias d'entrée : POST /files/generate-upload-url → PUT sur upload_url (SANS les identifiants) → public_url.
- Génération asynchrone : POST /{endpoint} (+ Idempotency-Key) → request_id, status_url → polling jusqu'à
  completed / failed / nsfw / canceled. Sortie : images[0].url ou video.url (fichiers gardés 7 jours : on les télécharge).
- Prix : POST /estimate/{endpoint} avec le même corps → {"usd": "0.094"}. L'API facture en DOLLARS (solde séparé de l'abonnement) ;
  « failed » et « nsfw » ne sont pas facturés.
Le plafond d'un projet est donc exprimé dans la même unité que ce que renvoie le fournisseur (dollars).
"""

from __future__ import annotations

import json
import os
import random
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass

from . import models
from .errors import Blocked

BASE = "https://api.higgsfield.ai"
TERMINAL = {"completed", "failed", "nsfw", "canceled"}


@dataclass
class Result:
    data: bytes          # PNG / MP4
    remote_id: str       # request_id Higgsfield
    credits: float       # coût facturé (dollars), = estimation acceptée avant l'appel


class GenerationFailed(RuntimeError):
    pass


class Provider:
    unit = "USD"

    def estimate_image(self, model: str, res: str) -> float:
        raise NotImplementedError

    def estimate_clip(self, model: str, res: str, seconds: int) -> float:
        raise NotImplementedError

    def image(self, model: str, prompt: str, refs: list[bytes], aspect: str, res: str) -> Result:
        raise NotImplementedError

    def clip(self, model: str, prompt: str, start: bytes, end: bytes, motion_ref: bytes | None,
             seconds: int, res: str, aspect: str) -> Result:
        raise NotImplementedError


def _urllib_http(method: str, url: str, body=None, headers=None, raw: bytes | None = None, timeout=120):
    h = dict(headers or {})
    data = raw
    if body is not None:
        data = json.dumps(body).encode()
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)


class HiggsfieldProvider(Provider):
    def __init__(self, http=None, sleep=time.sleep, poll_timeout=1200):
        key = os.environ.get("HIGGSFIELD_API_KEY", "")
        if ":" not in key:
            raise Blocked("Clé Higgsfield absente ou mal formée du worker : HIGGSFIELD_API_KEY doit valoir « key_id:key_secret » (console.higgsfield.ai).")
        self.auth = {"Authorization": f"Key {key}"}
        self.http, self.sleep, self.poll_timeout = http or _urllib_http, sleep, poll_timeout
        self.image_model = os.environ.get("HIGGSFIELD_IMAGE_MODEL", "grok")  # grok | qwen
        self.mode = os.environ.get("HIGGSFIELD_KLING_MODE", "std")            # std | pro

    # --- HTTP -----------------------------------------------------------
    def _json(self, method, path_or_url, body=None, extra=None):
        url = path_or_url if path_or_url.startswith("http") else f"{BASE}/{path_or_url}"
        for attempt in range(4):
            status, out, hdr = self.http(method, url, body, {**self.auth, **(extra or {})})
            if status == 429:
                self.sleep(min(float(hdr.get("Retry-After", 5)), 60))
                continue
            if status >= 500 and attempt < 3:
                self.sleep(2 ** attempt)
                continue
            break
        if status == 401:
            raise Blocked("Higgsfield refuse la clé (401) : vérifie HIGGSFIELD_API_KEY.")
        if status in (404, 423, 503):
            raise Blocked(f"Higgsfield : modèle indisponible pour ce compte ({status}) — {out[:200]!r}")
        if status >= 400:
            raise RuntimeError(f"Higgsfield {method} {url.split('?')[0]} → {status} {out[:300]!r}")
        return json.loads(out) if out else {}

    def _upload(self, data: bytes, content_type: str) -> str:
        up = self._json("POST", "files/generate-upload-url", {"content_type": content_type})
        st, out, _ = self.http("PUT", up["upload_url"], None, dict(up.get("upload_headers") or {"Content-Type": content_type}), data, 300)
        if st >= 300:
            raise RuntimeError(f"Envoi du média refusé ({st}).")
        return up["public_url"]

    # --- prix / génération ----------------------------------------------
    def _estimate(self, endpoint: str, body: dict) -> float:
        return float(self._json("POST", f"estimate/{endpoint}", body)["usd"])

    def _run(self, endpoint: str, body: dict, kind: str) -> tuple[bytes, str]:
        sub = self._json("POST", endpoint, body, {"Idempotency-Key": str(uuid.uuid4())})
        rid, url = sub["request_id"], sub["status_url"]
        delay, waited = 2.0, 0.0
        while True:
            st = self._json("GET", url)
            if st["status"] in TERMINAL:
                break
            if waited > self.poll_timeout:
                raise GenerationFailed(f"Délai dépassé ({self.poll_timeout} s), request {rid}.")
            d = delay + random.uniform(0, 0.5)
            self.sleep(d)
            waited += d
            delay = min(delay * 1.5, 10.0)
        if st["status"] != "completed":
            raise GenerationFailed(f"{st['status']} (non facturé) : {st.get('error') or 'contenu refusé ou échec'} — request {rid}")
        media = (st.get("images") or [{}])[0].get("url") if kind == "image" else (st.get("video") or {}).get("url")
        if not media:
            raise GenerationFailed(f"Réponse sans fichier, request {rid}.")
        status, data, _ = self.http("GET", media, None, {}, None, 300)  # CDN : pas d'identifiants
        if status >= 300:
            raise RuntimeError(f"Téléchargement impossible ({status}).")
        return data, rid

    # --- corps de requête par modèle ---------------------------------------
    def _image_body(self, model, prompt, urls, aspect, res):
        if self.image_model == "qwen":
            return models.ENDPOINT["qwen"], {"prompt": prompt, "image_urls": urls[:3], "resolution": res.lower(), "aspect_ratio": aspect}
        return models.ENDPOINT["grok"], {"prompt": prompt, "image_urls": urls[:10], "resolution": res.lower(), "aspect_ratio": aspect, "quality": "medium"}

    def _clip_body(self, model, prompt, start_url, end_url, motion_url, seconds, res, aspect):
        if model == "kling_3":
            return models.ENDPOINT["kling_3"][self.mode], {"prompt": prompt, "image_url": start_url, "last_image_url": end_url,
                                                          "duration": seconds, "sound": "off"}
        if model == "kling_o3":
            if not motion_url:
                raise Blocked("Kling O3 (video-edit) a besoin de l'aperçu 3D du mouvement : relance le plan 3D.")
            return models.ENDPOINT["kling_o3"], {"prompt": prompt, "video_urls": [motion_url], "image_urls": [start_url, end_url],
                                                 "mode": "pro" if self.mode == "pro" else "std"}
        if model == "seedance_25":
            body = {"prompt": prompt, "image_urls": [start_url, end_url], "duration": max(4, seconds), "resolution": res,
                    "aspect_ratio": aspect, "generate_audio": False}
            if motion_url:
                body["video_urls"] = [motion_url]
            return models.ENDPOINT["seedance_25"], body
        raise Blocked(f"Modèle de clip inconnu : {model}")

    def _prep_image(self, model, prompt, refs, aspect, res):
        urls = [self._upload(r, "image/png") for r in refs]
        return self._image_body(model, prompt, urls, aspect, res)

    def _prep_clip(self, model, prompt, start, end, motion, seconds, res, aspect):
        s, e = self._upload(start, "image/png"), self._upload(end, "image/png")
        m = self._upload(motion, "video/mp4") if motion else None
        return self._clip_body(model, prompt, s, e, m, seconds, res, aspect)

    # --- interface publique ---------------------------------------------------
    def estimate_image(self, model, res):
        ep, body = self._image_body(model, "estimate", ["https://example.com/a.png"], "16:9", res)
        return self._estimate(ep, body)

    def estimate_clip(self, model, res, seconds):
        ep, body = self._clip_body(model, "estimate", "https://example.com/a.png", "https://example.com/b.png",
                                   "https://example.com/m.mp4", seconds, res, "16:9")
        return self._estimate(ep, body)

    def image(self, model, prompt, refs, aspect, res):
        ep, body = self._prep_image(model, prompt, refs, aspect, res)
        est = self._estimate(ep, body)
        data, rid = self._run(ep, body, "image")
        return Result(data, rid, est)

    def clip(self, model, prompt, start, end, motion_ref, seconds, res, aspect):
        ep, body = self._prep_clip(model, prompt, start, end, motion_ref, seconds, res, aspect)
        est = self._estimate(ep, body)
        data, rid = self._run(ep, body, "video")
        return Result(data, rid, est)


def get_provider() -> Provider:
    return HiggsfieldProvider()
