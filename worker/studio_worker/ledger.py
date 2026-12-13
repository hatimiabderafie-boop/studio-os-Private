"""Plafond de dépense par projet (CLAUDE.md §2.2) : estimer avant, refuser au-delà, avertir à 80 %, journaliser chaque appel."""

from __future__ import annotations

from .errors import Blocked


class Ledger:
    def __init__(self, db, job, project: dict):
        self.db, self.job, self.pid = db, job, project["id"]
        self.plafond = float(project.get("plafond") or 0)
        if not self.plafond > 0:
            raise Blocked("Aucun plafond de crédits sur ce projet : fixe-le dans les réglages du projet.")
        rows = db.select("spend", f"project_id=eq.{self.pid}&select=credits") or []
        self.spent = sum(float(r["credits"]) for r in rows)
        self.job_cost = 0.0
        self._warned = False
        self.open_cost = 0.0  # tâches préparées mais pas encore payées (mode session)

    def check(self, estimate: float):
        """Appelé AVANT chaque appel payant. `estimate` inclut déjà les tâches ouvertes en mode session."""
        after = self.spent + estimate
        if after > self.plafond:
            raise Blocked(
                f"Plafond atteint : {after:.2f} crédits dépasseraient {self.plafond:.2f} "
                f"(déjà dépensé {self.spent:.2f}). Monte le plafond pour continuer."
            )
        if after >= 0.8 * self.plafond and not self._warned:
            self._warned = True
            self.job.log(f"⚠ {after:.2f} / {self.plafond:.2f} crédits après cet appel (≥ 80 %).")

    def record(self, etape: str, moteur: str, credits: float, estime: float):
        self.db.insert("spend", {"project_id": self.pid, "job_id": self.job.id, "etape": etape,
                                 "moteur": moteur, "credits": credits, "estime": estime})
        self.spent += credits
        self.job_cost += credits
        self.db.update("jobs", f"id=eq.{self.job.id}", {"cout": round(self.job_cost, 2)})
