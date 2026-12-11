"""Tests du vérificateur de trajet et du réparateur (sans Blender)."""
import copy
import json
import pathlib

from studio_worker import geometry, planner

SPEC = json.loads((pathlib.Path(__file__).parents[2] / "reference/blender/F3_A_exemple_spec.json").read_text())


def test_example_path_is_refused():
    # Le trajet d'origine de l'exemple traverse un mur : le vérificateur doit le refuser.
    spec = copy.deepcopy(SPEC)
    r = geometry.check(spec, geometry.build_segments(spec))
    assert r["verdict"] != "OK"
    assert r["walls_crossed"] >= 1


def test_repair_gives_valid_path():
    spec, segs, report, fixes = planner.repair(copy.deepcopy(SPEC))
    assert report["verdict"] == "OK"
    assert report["walls_crossed"] == 0
    assert len(segs) >= 1 and fixes


def test_repaired_path_is_continuous():
    spec, segs, report, _ = planner.repair(copy.deepcopy(SPEC))
    assert all(s.seconds >= 5 for s in segs)
    assert report["seconds_total"] == sum(s.seconds for s in segs) or abs(report["seconds_total"] - sum(s.seconds for s in segs)) < 1e-6


def test_blocked_is_same_class_when_main_runs_as_script():
    # Régression : `python -m studio_worker.main` ne doit pas dupliquer la classe Blocked.
    from studio_worker import errors, jobs_plan3d, main

    assert jobs_plan3d.Blocked is errors.Blocked is main.Blocked
