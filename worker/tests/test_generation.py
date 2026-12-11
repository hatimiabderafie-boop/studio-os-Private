"""Jobs images/vidéos testés sans réseau ni crédits : faux fournisseur, fausse base, faux vérificateur."""

import io
import os
import re
import subprocess
import uuid

import pytest
from PIL import Image

from studio_worker import jobs_images, jobs_videos, models
from studio_worker.errors import Blocked


def png(color=(120, 120, 120)):
    b = io.BytesIO()
    Image.new("RGB", (64, 36), color).save(b, "PNG")
    return b.getvalue()


def mp4(path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=64x36:rate=24:duration=1",
                    "-pix_fmt", "yuv420p", path], check=True)
    return open(path, "rb").read()


class FakeDB:
    def __init__(self, tables):
        self.t = {k: [dict(r) for r in v] for k, v in tables.items()}
        self.files = {}

    def _match(self, rows, q):
        for part in q.split("&"):
            m = re.match(r"(\w+)=eq\.(.*)", part)
            if m:
                rows = [r for r in rows if str(r.get(m.group(1))) == m.group(2)]
        return rows

    def select(self, table, q):
        return [dict(r) for r in sorted(self._match(self.t.get(table, []), q), key=lambda r: r.get("n", 0))]

    def insert(self, table, rows):
        rows = rows if isinstance(rows, list) else [rows]
        self.t.setdefault(table, []).extend(dict(r) for r in rows)

    def update(self, table, q, patch):
        for r in self._match(self.t.get(table, []), q):
            r.update(patch)

    def download(self, path, local):
        open(local, "wb").write(self.files[path])
        return local

    def upload(self, path, local, content_type=None):
        self.files[path] = open(local, "rb").read()
        return path


class Job:
    def __init__(self, pid):
        self.id = str(uuid.uuid4())
        self.row = {"id": self.id, "project_id": pid, "shot_ids": []}
        self.lines = []

    def log(self, l):
        self.lines.append(l)


class Fake:
    """Fournisseur factice : compte les appels et facture selon le tarif de référence."""

    def __init__(self, work):
        self.calls, self.work = [], work

    def estimate_image(self, model, res):
        return 1.0

    def estimate_clip(self, model, res, s):
        return models.clip_price(model, res) or 10.0

    def image(self, model, prompt, refs, aspect, res):
        self.calls.append(("image", model))
        return type("R", (), {"data": png(), "remote_id": "img1", "credits": 1.0})

    def clip(self, model, prompt, start, end, motion, s, res, aspect):
        self.calls.append(("clip", model))
        return type("R", (), {"data": mp4(os.path.join(self.work, "c.mp4")), "remote_id": "clip1", "credits": self.estimate_clip(model, res, s)})


def project(**kw):
    return {"id": "P", "plafond": 100, "test": True, "path_ok": True, "format": "16:9", "finitions": "sol parquet", **kw}


def shots(n, **kw):
    return [{"id": f"s{i}", "project_id": "P", "n": i, "src_path": f"src{i}", "scene": "salon", "move": "dolly",
             "move_preview_path": None, **kw} for i in range(1, n + 1)]


def ok(*a, **k):
    return {"verdict": "OK", "score": 9, "cause": ""}


def test_images_ok_one_call_each_and_spend(tmp_path):
    db = FakeDB({"projects": [project()], "shots": shots(3), "refs": [], "spend": []})
    for i in range(1, 4):
        db.files[f"src{i}"] = png()
    job, fk = Job("P"), Fake(str(tmp_path))
    res = jobs_images.handle(db, job, str(tmp_path), fk, ok)
    assert res["images"] == 3 and res["credits"] == 3.0
    assert [c[0] for c in fk.calls] == ["image"] * 3
    assert len(db.t["spend"]) == 3 and all(s["img_path"] for s in db.select("shots", "project_id=eq.P"))


def test_images_retry_once_then_keep_best(tmp_path):
    db = FakeDB({"projects": [project()], "shots": shots(1), "refs": [], "spend": []})
    db.files["src1"] = png()
    scores = iter([{"verdict": "À REFAIRE", "score": 3, "cause": "mur en trop"}, {"verdict": "À REFAIRE", "score": 6, "cause": "reflet"}])
    fk = Fake(str(tmp_path))
    res = jobs_images.handle(db, Job("P"), str(tmp_path), fk, lambda *a, **k: next(scores))
    assert len(fk.calls) == 2  # 1 régénération max
    assert res["a_verifier"] == [1]
    assert "reflet" in db.select("shots", "id=eq.s1")[0]["note"]


def test_images_blocked_without_validated_path(tmp_path):
    db = FakeDB({"projects": [project(path_ok=False)], "shots": shots(2), "spend": []})
    with pytest.raises(Blocked):
        jobs_images.handle(db, Job("P"), str(tmp_path), Fake(str(tmp_path)), ok)


def test_budget_refuses_before_paying(tmp_path):
    db = FakeDB({"projects": [project(plafond=2)], "shots": shots(5), "refs": [], "spend": []})
    for i in range(1, 6):
        db.files[f"src{i}"] = png()
    fk = Fake(str(tmp_path))
    with pytest.raises(Blocked, match="Plafond"):
        jobs_images.handle(db, Job("P"), str(tmp_path), fk, ok)
    assert len(fk.calls) == 2  # 2 crédits dépensés, la 3e image est refusée AVANT l'appel


def test_no_plafond_blocks(tmp_path):
    db = FakeDB({"projects": [project(plafond=0)], "shots": shots(2), "refs": [], "spend": []})
    with pytest.raises(Blocked, match="plafond"):
        jobs_images.handle(db, Job("P"), str(tmp_path), Fake(str(tmp_path)), ok)


def validated(n):
    return [dict(s, img_path=f"img{s['n']}", valid_me=True, valid_client=True) for s in shots(n)]


def test_videos_need_both_validations(tmp_path):
    ss = validated(3)
    ss[1]["valid_client"] = False
    db = FakeDB({"projects": [project()], "shots": ss, "spend": []})
    with pytest.raises(Blocked, match="validée"):
        jobs_videos.handle(db, Job("P"), str(tmp_path), Fake(str(tmp_path)), ok)


def test_videos_start_cheap_and_climb_ladder(tmp_path):
    db = FakeDB({"projects": [project(test=False)], "shots": validated(2), "spend": []})
    for i in (1, 2):
        db.files[f"img{i}"] = png()
    verdicts = iter([{"verdict": "À REFAIRE", "score": 4, "cause": "morphing"}, {"verdict": "OK", "score": 9, "cause": ""}])
    fk = Fake(str(tmp_path))
    res = jobs_videos.handle(db, Job("P"), str(tmp_path), fk, lambda *a, **k: next(verdicts))
    assert [c[1] for c in fk.calls] == ["kling_3", "kling_4"]
    assert res["clips"] == 1 and res["a_verifier"] == []
    assert res["credits"] == 8.75 + 18.75
    assert db.select("shots", "id=eq.s1")[0]["method"] == "A"


def test_videos_stop_when_budget_gone_keeps_best(tmp_path):
    db = FakeDB({"projects": [project(test=False, plafond=10)], "shots": validated(2), "spend": []})
    for i in (1, 2):
        db.files[f"img{i}"] = png()
    fk = Fake(str(tmp_path))
    res = jobs_videos.handle(db, Job("P"), str(tmp_path), fk, lambda *a, **k: {"verdict": "À REFAIRE", "score": 5, "cause": "saut"})
    assert [c[1] for c in fk.calls] == ["kling_3"]  # Kling 4.0 (18,75) dépasserait 10
    assert res["a_verifier"] == [1]


def test_ladder_order():
    assert models.LADDER == ["kling_3", "kling_4", "veo_31_fast", "seedance_25"]
    assert models.next_rung("seedance_25") is None
