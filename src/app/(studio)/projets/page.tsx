import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { StepBar } from "@/components/projects/step-bar";
import { CreditBar } from "@/components/projects/credit-bar";
import { listProjects } from "@/lib/data";
import { livrableLabel, stepState, STEPS } from "@/lib/domain";

export const metadata: Metadata = { title: "Projets" };

export default async function ProjetsPage() {
  const projects = await listProjects();

  return (
    <>
      <PageHeader
        title="Projets"
        action={
          <Link href="/projets/nouveau" className={buttonClass("primary", "lg")}>
            <Plus className="size-[18px]" aria-hidden />
            Nouveau projet
          </Link>
        }
      />
      {projects.length === 0 ? (
        <EmptyState title="Aucun projet">Crée le premier : nom, livrable, plafond. Une minute.</EmptyState>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {projects.map((p) => {
            const { current } = stepState(p);
            const step = STEPS.find((s) => s.key === current)!;
            return (
              <Link key={p.id} href={`/projets/${p.id}`} className="group">
                <Card className="grid h-full gap-4 p-4 transition-colors group-hover:border-line-strong group-hover:bg-raised/40">
                  <div className="grid gap-1">
                    <h2 className="text-[16px]">{p.nom}</h2>
                    <p className="text-[13px] text-mute">
                      {[p.client?.nom, p.ville].filter(Boolean).join(" · ") || "Sans client"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip>{livrableLabel(p.livrable)}</Chip>
                    {p.test ? <Chip tone="vio">Mode test</Chip> : null}
                  </div>
                  <div className="grid gap-2">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-mute">
                        Étape {step.n} · <span className="text-fg">{step.label}</span>
                      </span>
                    </div>
                    <StepBar project={p} />
                  </div>
                  <CreditBar depense={p.depense} plafond={Number(p.plafond)} compact />
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
