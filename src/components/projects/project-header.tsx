import Link from "next/link";
import { ArrowLeft, Settings2 } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CreditBar } from "./credit-bar";
import { livrableLabel } from "@/lib/domain";
import type { ProjectRow } from "@/lib/data";

export function ProjectHeader({ project }: { project: ProjectRow }) {
  return (
    <div className="grid gap-4 border-b border-line pb-5">
      <div className="flex items-center justify-between gap-2">
        <Link href="/projets" className={buttonClass("ghost", "md", "-ml-3")}>
          <ArrowLeft className="size-4" aria-hidden />
          Projets
        </Link>
        <Link href={`/projets/${project.id}/reglages`} className={buttonClass("secondary", "md")}>
          <Settings2 className="size-4" aria-hidden />
          Réglages
        </Link>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-[22px] md:text-[26px]">{project.nom}</h1>
          <div className="flex flex-wrap gap-1.5">
            <Chip>{livrableLabel(project.livrable)}</Chip>
            <Chip>{project.format}</Chip>
            {project.client ? <Chip>{project.client.nom}</Chip> : null}
            {project.test ? <Chip tone="vio">Mode test</Chip> : <Chip tone="blue">Livraison</Chip>}
          </div>
        </div>
        <CreditBar depense={project.depense} plafond={Number(project.plafond)} />
      </div>
    </div>
  );
}
