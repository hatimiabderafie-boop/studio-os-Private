"""
Boucle du worker : prend un job (claim_job), l'exécute, journalise chaque ligne dans job_logs,
signale qu'il est vivant (heartbeat) et range le résultat. Un job qui plante est repris
automatiquement par claim_job (3 tentatives).

    python -m studio_worker.main            # boucle infinie
    python -m studio_worker.main --once     # un seul job puis sortie
"""

from __future__ import annotations

import os
import shutil
import socket
import sys
import tempfile
import threading
import time
import traceback
from datetime import datetime, timezone

from .errors import Blocked
from .supa import Supa

POLL_SECONDS = 5


def now():
    return datetime.now(timezone.utc).isoformat()


class Job:
    def __init__(self, db: Supa, row: dict):
        self.db, self.row, self.id = db, row, row["id"]
        self._stop = threading.Event()
        threading.Thread(target=self._beat, daemon=True).start()

    def _beat(self):
        while not self._stop.wait(60):
            try:
                self.db.update("jobs", f"id=eq.{self.id}", {"heartbeat_at": now()})
            except Exception:
                pass

    def log(self, line: str):
        print(f"[{self.row['action']} {self.id[:8]}] {line}", flush=True)
        try:
            self.db.insert("job_logs", {"job_id": self.id, "ligne": line[:2000]})
        except Exception:
            pass

    def finish(self, statut: str, raison: str | None = None, result: dict | None = None):
        self._stop.set()
        patch = {"statut": statut, "raison": raison, "finished_at": now()}
        if result is not None:
            patch["result"] = result
        self.db.update("jobs", f"id=eq.{self.id}", patch)


def run_job(db: Supa, job: Job):
    action = job.row["action"]
    work = tempfile.mkdtemp(prefix=f"studio-{action}-")
    try:
        if action == "plan3d":
            from .jobs_plan3d import handle
        elif action == "montage":
            from .jobs_montage import handle
        elif action == "images":
            from .jobs_images import handle
        elif action == "videos":
            from .jobs_videos import handle
        else:
            raise Blocked(f"L'action « {action} » n'est pas gérée par le worker.")
        result = handle(db, job, work)
        job.finish("terminé", None, result)
        job.log("Terminé.")
    except Blocked as e:
        job.log(f"Bloqué : {e}")
        job.finish("bloqué", str(e))
    except Exception as e:  # noqa: BLE001
        job.log("Erreur : " + str(e)[:500])
        traceback.print_exc()
        job.finish("erreur", str(e)[:500])
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main():
    db = Supa()
    worker = os.environ.get("FLY_MACHINE_ID") or socket.gethostname()
    once = "--once" in sys.argv
    idle_exit = int(os.environ.get("STUDIO_IDLE_EXIT", "0"))  # 0 = jamais
    idle_since = time.monotonic()
    print(f"Studio OS worker prêt ({worker}).", flush=True)
    while True:
        try:
            rows = db.rpc("claim_job", {"p_worker": worker}) or []
        except Exception as e:  # réseau : on réessaie
            print("claim_job :", e, flush=True)
            rows = []
        if rows:
            job = Job(db, rows[0])
            job.log(f"Démarré sur {worker} (tentative {rows[0]['tentatives']}).")
            run_job(db, job)
            idle_since = time.monotonic()
            if once:
                return
            continue
        if once:
            return
        if idle_exit and time.monotonic() - idle_since > idle_exit:
            print("Aucun job depuis un moment : arrêt (l'app me réveillera).", flush=True)
            return
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()
