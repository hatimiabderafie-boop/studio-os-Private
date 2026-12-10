import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { listJournal, listProjects } from "@/lib/data";
import { JOURNAL_STATUTS, journalTone, type JournalStatut } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { StatutButtons } from "./statut-buttons";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage({ searchParams }: PageProps<"/journal">) {
  const { statut } = await searchParams;
  const filter = JOURNAL_STATUTS.find((s) => s === statut);
  const [all, projects] = await Promise.all([listJournal(), listProjects()]);
  const entries = filter ? all.filter((e) => e.statut === filter) : all;
  const names = new Map(projects.map((p) => [p.id, p.nom]));
  const count = (s?: JournalStatut) => (s ? all.filter((e) => e.statut === s).length : all.length);

  return (
    <>
      <PageHeader
        title="Journal"
        subtitle="Défauts, retours client, idées, outils, veille. La bibliothèque change seulement après validation."
        action={
          <Link href="/journal/nouveau" className={buttonClass("primary", "lg")}>
            <Plus className="size-[18px]" aria-hidden />
            Nouvelle entrée
          </Link>
        }
      />
      <nav aria-label="Statut">
        <div className="grid grid-cols-5 gap-1 rounded-lg border border-line bg-surface p-1 md:inline-flex">
          {[undefined, ...JOURNAL_STATUTS].map((s) => {
            const active = s === filter;
            return (
              <Link
                key={s ?? "tous"}
                href={s ? `/journal?statut=${encodeURIComponent(s)}` : "/journal"}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 text-[12.5px] font-medium capitalize md:px-3 md:text-[13px]",
                  active ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "text-mute hover:text-fg",
                )}
              >
                {s ?? "Tous"}
                <span className="text-[11px] tabular-nums text-faint">{count(s)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      {entries.length === 0 ? (
        <EmptyState title="Rien ici">Chaque défaut, retour client ou idée devient une entrée.</EmptyState>
      ) : (
        <div className="grid gap-2.5">
          {entries.map((e) => (
            <Card key={e.id} className="grid gap-3 p-4">
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-mute">
                <Chip tone={journalTone(e.statut)}>{e.statut}</Chip>
                <Chip>{e.type}</Chip>
                <span className="tabular-nums">{new Date(e.date).toLocaleDateString("fr-FR")}</span>
                {e.section ? <span>· {e.section}</span> : null}
                {e.project_id && names.get(e.project_id) ? (
                  <Link href={`/projets/${e.project_id}`} className="underline decoration-line-strong underline-offset-2 hover:text-fg">
                    · {names.get(e.project_id)}
                  </Link>
                ) : null}
              </div>
              <p className="whitespace-pre-line text-[14.5px]">{e.texte}</p>
              {e.cause || e.action ? (
                <dl className="grid gap-1 text-[13px]">
                  {e.cause ? (
                    <div className="flex gap-2">
                      <dt className="w-14 shrink-0 text-faint">Cause</dt>
                      <dd className="text-mute">{e.cause}</dd>
                    </div>
                  ) : null}
                  {e.action ? (
                    <div className="flex gap-2">
                      <dt className="w-14 shrink-0 text-faint">Action</dt>
                      <dd className="text-mute">{e.action}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatutButtons id={e.id} statut={e.statut} />
                {e.lien ? (
                  <a href={e.lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12.5px] text-mute hover:text-fg">
                    <ExternalLink className="size-3.5" aria-hidden /> Lien
                  </a>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
