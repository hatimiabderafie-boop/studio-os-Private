"""Client Supabase minimal (REST + Storage) avec la clé service. Variables : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY."""

from __future__ import annotations

import json
import mimetypes
import os
import urllib.error
import urllib.parse
import urllib.request

BUCKET = "studio"


class Supa:
    def __init__(self, url: str | None = None, key: str | None = None):
        self.url = (url or os.environ["SUPABASE_URL"]).rstrip("/")
        self.key = key or os.environ["SUPABASE_SERVICE_ROLE_KEY"]

    def _req(self, method: str, path: str, body=None, headers=None, raw: bytes | None = None):
        h = {"apikey": self.key, "Authorization": f"Bearer {self.key}"}
        h.update(headers or {})
        data = raw
        if body is not None:
            data = json.dumps(body).encode()
            h["Content-Type"] = "application/json"
        req = urllib.request.Request(self.url + path, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                out = r.read()
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"Supabase {method} {path.split('?')[0]} → {e.code} {e.read()[:300]!r}") from None
        if not out:
            return None
        ctype = r.headers.get("Content-Type", "")
        return json.loads(out) if "json" in ctype else out

    # --- tables ---------------------------------------------------------
    def select(self, table: str, query: str):
        return self._req("GET", f"/rest/v1/{table}?{query}")

    def insert(self, table: str, rows):
        return self._req("POST", f"/rest/v1/{table}", rows, {"Prefer": "return=representation"})

    def update(self, table: str, query: str, patch: dict):
        return self._req("PATCH", f"/rest/v1/{table}?{query}", patch, {"Prefer": "return=representation"})

    def delete(self, table: str, query: str):
        return self._req("DELETE", f"/rest/v1/{table}?{query}")

    def rpc(self, fn: str, args: dict):
        return self._req("POST", f"/rest/v1/rpc/{fn}", args)

    # --- storage --------------------------------------------------------
    def upload(self, path: str, local: str, content_type: str | None = None):
        ctype = content_type or mimetypes.guess_type(local)[0] or "application/octet-stream"
        with open(local, "rb") as fh:
            self._req("POST", f"/storage/v1/object/{BUCKET}/{urllib.parse.quote(path)}", raw=fh.read(),
                      headers={"Content-Type": ctype, "x-upsert": "true"})
        return path

    def download(self, path: str, local: str):
        data = self._req("GET", f"/storage/v1/object/{BUCKET}/{urllib.parse.quote(path)}")
        with open(local, "wb") as fh:
            fh.write(data if isinstance(data, (bytes, bytearray)) else json.dumps(data).encode())
        return local

    def sign(self, path: str, ttl: int = 86400) -> str:
        """Lien public temporaire (le bucket est privé) : la session de génération en a besoin pour importer les médias."""
        out = self._req("POST", f"/storage/v1/object/sign/{BUCKET}/{urllib.parse.quote(path)}", {"expiresIn": ttl})
        return self.url + "/storage/v1" + out["signedURL"]

    def download_url(self, url: str, local: str):
        with urllib.request.urlopen(url, timeout=300) as r, open(local, "wb") as fh:
            fh.write(r.read())
        return local

    def remove_prefix(self, prefix: str):
        items = self._req("POST", f"/storage/v1/object/list/{BUCKET}", {"prefix": prefix, "limit": 1000}) or []
        names = [f"{prefix.rstrip('/')}/{i['name']}" for i in items if i.get("id")]
        if names:
            self._req("DELETE", f"/storage/v1/object/{BUCKET}", {"prefixes": names})
