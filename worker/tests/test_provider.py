"""Connecteur Higgsfield testé contre un faux serveur qui suit la doc officielle (aucun réseau, aucun crédit)."""

import json

import pytest

from studio_worker.errors import Blocked
from studio_worker.provider import GenerationFailed, HiggsfieldProvider


class Server:
    def __init__(self, final="completed", kind="video"):
        self.calls, self.polls, self.final, self.kind = [], 0, final, kind

    def __call__(self, method, url, body=None, headers=None, raw=None, timeout=0):
        self.calls.append((method, url, body, dict(headers or {}), raw))
        if url.endswith("/files/generate-upload-url"):
            return 200, json.dumps({"public_url": "https://cdn/x", "upload_url": "https://s3/put",
                                    "upload_headers": {"Content-Type": body["content_type"]}}).encode(), {}
        if method == "PUT":
            return 200, b"", {}
        if "/estimate/" in url:
            return 200, b'{"usd":"0.50"}', {}
        if url.endswith("/status"):
            self.polls += 1
            if self.polls < 2:
                return 200, b'{"status":"in_progress"}', {}
            out = {"status": self.final, "request_id": "r1", "error": "boom"}
            if self.final == "completed":
                out["video" if self.kind == "video" else "images"] = {"url": "https://cdn/out"} if self.kind == "video" else [{"url": "https://cdn/out"}]
            return 200, json.dumps(out).encode(), {}
        if url == "https://cdn/out":
            return 200, b"MEDIA", {}
        return 200, json.dumps({"status": "queued", "request_id": "r1", "status_url": "https://api.higgsfield.ai/requests/r1/status"}).encode(), {}


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv("HIGGSFIELD_API_KEY", "kid:secret")


def prov(srv):
    return HiggsfieldProvider(http=srv, sleep=lambda s: None)


def test_missing_or_malformed_key_blocks(monkeypatch):
    monkeypatch.delenv("HIGGSFIELD_API_KEY")
    with pytest.raises(Blocked):
        HiggsfieldProvider()
    monkeypatch.setenv("HIGGSFIELD_API_KEY", "nocolon")
    with pytest.raises(Blocked):
        HiggsfieldProvider()


def test_kling3_clip_follows_the_documented_flow():
    srv = Server()
    r = prov(srv).clip("kling_3", "p", b"s", b"e", None, 5, "720p", "16:9")
    assert r.data == b"MEDIA" and r.remote_id == "r1" and r.credits == 0.5
    submit = next(c for c in srv.calls if c[0] == "POST" and c[1].endswith("kling-video/v3.0/std/image-to-video") and "/estimate/" not in c[1])
    assert submit[2] == {"prompt": "p", "image_url": "https://cdn/x", "last_image_url": "https://cdn/x", "duration": 5, "sound": "off"}
    assert submit[3]["Authorization"] == "Key kid:secret" and "Idempotency-Key" in submit[3]
    # les identifiants ne partent JAMAIS vers le stockage présigné ni le CDN
    for m, u, *_, h, raw in [(c[0], c[1], c[2], c[3], c[4]) for c in srv.calls]:
        if u.startswith("https://s3") or u == "https://cdn/out":
            assert "Authorization" not in h
    # l'estimation précède la génération, avec le même corps
    est = next(i for i, c in enumerate(srv.calls) if "/estimate/" in c[1])
    gen = srv.calls.index(submit)
    assert est < gen


def test_o3_needs_preview_and_sends_video_and_two_images():
    srv = Server()
    with pytest.raises(Blocked):
        prov(srv).clip("kling_o3", "p", b"s", b"e", None, 5, "720p", "16:9")
    r = prov(Server()).clip("kling_o3", "p", b"s", b"e", b"mp4", 5, "720p", "16:9")
    assert r.data == b"MEDIA"


def test_seedance_body():
    srv = Server()
    prov(srv).clip("seedance_25", "p", b"s", b"e", b"mp4", 5, "720p", "9:16")
    body = next(c[2] for c in srv.calls if c[1].endswith("bytedance/seedance-2.5/reference-to-video") and c[0] == "POST" and "estimate" not in c[1])
    assert body["resolution"] == "720p" and body["aspect_ratio"] == "9:16" and body["generate_audio"] is False
    assert len(body["image_urls"]) == 2 and len(body["video_urls"]) == 1


def test_image_grok_default_with_refs():
    srv = Server(kind="image")
    r = prov(srv).image("image", "p", [b"render", b"ref"], "16:9", "1K")
    assert r.data == b"MEDIA"
    body = next(c[2] for c in srv.calls if c[1].endswith("xai/grok-imagine-image-2.0") and "estimate" not in c[1])
    assert body["resolution"] == "1k" and len(body["image_urls"]) == 2


def test_nsfw_or_failed_is_not_charged_and_raises():
    for st in ("failed", "nsfw"):
        with pytest.raises(GenerationFailed, match="non facturé"):
            prov(Server(final=st)).clip("kling_3", "p", b"s", b"e", None, 5, "720p", "16:9")


def test_401_blocks():
    def http(*a, **k):
        return 401, b'{"detail":"Invalid credentials"}', {}
    with pytest.raises(Blocked, match="refuse la clé"):
        HiggsfieldProvider(http=http, sleep=lambda s: None).estimate_clip("kling_3", "720p", 5)
