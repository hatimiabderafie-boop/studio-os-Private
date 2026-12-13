"""Mode session : préparation des tâches, collecte, vérification, retry, échelle, plafond."""

import uuid

import pytest

from studio_worker import gen_session, models, session_stages
from studio_worker.errors import Blocked

from test_generation import FakeDB, Job, mp4, png, project, shots, validated


class SDB(FakeDB):
    def __init__(self, tables, urls=None):
        super().__init__(tables)
        self.urls = urls or {}
        self.t.setdefault("gen_tasks", [])

    def insert(self, table, rows):
        rows = rows if isinstance(rows, list) else [rows]
        for r in rows:
            r = dict(r)
            if table == "gen_tasks":
                r.setdefault("id", str(uuid.uuid4()))
                r.setdefault("status", "pending")
            self.t.setdefault(table, []).append(r)

    def sign(self, path, ttl=86400):
        return f"https://signed/{path}"

    def download_url(self, url, local):
        open(local, "wb").write(self.urls[url])
        return local

    def tasks(self, **kw):
        return [t for t in self.t["gen_tasks"] if all(t.get(k) == v for k, v in kw.items())]


def ok(*a, **k):
    return {"verdict": "OK", "score": 9, "cause": ""}


def bad(*a, **k):
    return {"verdict": "À REFAIRE", "score": 3, "cause": "mur en trop"}


def base(n=2, **pk):
    db = SDB({"projects": [project(**pk)], "shots": shots(n), "refs": [], "spend": []})
    for i in range(1, n + 1):
        db.files[f"src{i}"] = png()
    return db


def test_prepare_creates_pending_tasks_with_signed_links_and_counts_commitment(tmp_path):
    db = base(3)
    res = session_stages.images(db, Job("P"), str(tmp_path), ok)
    assert res["preparees"] == 3 and res["en_attente"] == 3 and res["credits_engages"] == 3 * 0.75
    t = db.tasks(kind="image")[0]
    assert t["input_urls"][0].startswith("https://signed/src") and t["status"] == "pending"
    # relancer sans que la session ait travaillé ne crée pas de doublons
    res = session_stages.images(db, Job("P"), str(tmp_path), ok)
    assert res["preparees"] == 0 and len(db.tasks(kind="image")) == 3


def test_plafond_counts_open_tasks_before_preparing(tmp_path):
    db = base(5, plafond=2)  # 3 images à 0,75 = 2,25 > 2
    with pytest.raises(Blocked, match="Plafond"):
        session_stages.images(db, Job("P"), str(tmp_path), ok)
    assert len(db.tasks(kind="image")) == 2


def test_collect_ok_stores_image_and_records_real_spend(tmp_path):
    db = base(1)
    session_stages.images(db, Job("P"), str(tmp_path), ok)
    t = db.tasks(kind="image")[0]
    t.update(status="done", result_url="https://cdn/r1", credits_spent=0.8)
    db.urls["https://cdn/r1"] = png((9, 9, 9))
    res = session_stages.images(db, Job("P"), str(tmp_path), ok)
    assert res["collectes"] == 1 and res["credits_depenses"] == 0.8 and res["en_attente"] == 0
    assert db.select("shots", "id=eq.s1")[0]["img_path"] and t["status"] == "collected"
    assert db.t["spend"][0]["credits"] == 0.8


def test_collect_rejected_makes_one_retry_then_keeps_best(tmp_path):
    db = base(1)
    j = lambda: Job("P")
    session_stages.images(db, j(), str(tmp_path), bad)
    for n in (1, 2):
        t = [x for x in db.tasks(kind="image") if x["status"] == "pending"][0]
        t.update(status="done", result_url=f"https://cdn/r{n}", credits_spent=0.75)
        db.urls[f"https://cdn/r{n}"] = png()
        res = session_stages.images(db, j(), str(tmp_path), bad)
    assert len(db.tasks(kind="image")) == 2          # un seul retry
    assert res["a_verifier"] == [1] and "mur en trop" in db.select("shots", "id=eq.s1")[0]["note"]


def test_clips_need_validations(tmp_path):
    ss = validated(2)
    ss[0]["valid_client"] = False
    db = SDB({"projects": [project()], "shots": ss, "spend": []})
    with pytest.raises(Blocked, match="validée"):
        session_stages.clips(db, Job("P"), str(tmp_path), ok)


def test_clips_climb_ladder_on_failed_check(tmp_path):
    db = SDB({"projects": [project()], "shots": validated(2), "spend": []})
    for i in (1, 2):
        db.files[f"img{i}"] = png()
    clip = mp4(str(tmp_path / "c.mp4"))
    session_stages.clips(db, Job("P"), str(tmp_path), bad)
    assert db.tasks(kind="clip")[0]["model"] == "kling_3"
    for n, model in enumerate(["kling_3", "kling_o3"], 1):
        t = [x for x in db.tasks(kind="clip") if x["status"] == "pending"][0]
        assert t["model"] == model
        t.update(status="done", result_url=f"https://cdn/c{n}", credits_spent=models.SESSION_PRICE[model])
        db.urls[f"https://cdn/c{n}"] = clip
        session_stages.clips(db, Job("P"), str(tmp_path), ok if n == 2 else bad)
    s = db.select("shots", "id=eq.s1")[0]
    assert s["clip_path"] and s["method"] == "A" and s["note"] == "kling_o3"
    assert sum(r["credits"] for r in db.t["spend"]) == 6.25 + 5.0
