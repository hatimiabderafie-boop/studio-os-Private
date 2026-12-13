"""
Mode « crédits du plan via session planifiée ».

Le worker ne génère rien lui-même. À chaque passage de job (images / videos) :
  1. COLLECTE  : les tâches `done` (la session a écrit result_url + credits_spent) sont téléchargées,
                 vérifiées par Claude, rangées ; un « À REFAIRE » crée une nouvelle tâche (1 retry image, échelle pour les clips).
  2. PRÉPARE   : pour chaque image / clip manquant sans tâche ouverte, une tâche `pending` avec liens signés (24 h).
Le job se termine avec le nombre de tâches en attente : la session les exécute, puis on relance le job.
Le plafond du projet compte les dépenses ET les tâches ouvertes (estimées) : on refuse avant de préparer.
"""

from __future__ import annotations

import os

from . import models
from .errors import Blocked

OPEN = ("pending", "running", "done")


def open_tasks(db, pid: str, kind: str) -> list[dict]:
    return [t for t in (db.select("gen_tasks", f"project_id=eq.{pid}&kind=eq.{kind}&select=*") or []) if t["status"] in OPEN]


def committed(db, pid: str) -> float:
    return sum(float(t["est_credits"]) for t in (db.select("gen_tasks", f"project_id=eq.{pid}&select=est_credits,status") or [])
               if t["status"] in OPEN)


def add_task(db, ledger, job, p: dict, shot: dict, kind: str, model: str, attempt: int, prompt: str,
             inputs: list[str], aspect: str, seconds: int | None = None) -> dict:
    est = models.SESSION_PRICE[model]
    ledger.check(est + ledger.open_cost)
    row = {"project_id": p["id"], "job_id": job.id, "shot_id": shot["id"], "kind": kind, "model": model, "attempt": attempt,
           "prompt": prompt, "input_urls": inputs, "aspect": aspect, "seconds": seconds, "est_credits": est}
    db.insert("gen_tasks", row)
    ledger.open_cost += est
    return row


def finish_task(db, task: dict, status: str):
    db.update("gen_tasks", f"id=eq.{task['id']}", {"status": status})


def fetch(db, url: str, work: str, name: str) -> bytes:
    return open(db.download_url(url, os.path.join(work, name)), "rb").read()
