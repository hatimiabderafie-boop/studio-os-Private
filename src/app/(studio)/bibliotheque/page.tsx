import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { KINDS, isKind, statusTone, type LibraryItem } from "@/lib/library/kinds";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Bibliothèque" };

export default async function BibliothequePage({ searchParams }: PageProps<"/bibliotheque">) {
  const { type } = await searchParams;
  const current = isKind(typeof type === "string" ? type : undefined) ? (type as LibraryItem["kind"]) : "preset";

  const supabase = await createClient();
  const { data: all, error } = await supabase
    .from("library")
    .select("id, kind, titre, statut, body, lien, ordre")
    .order("ordre");

  const items = (all ?? []) as LibraryItem[];
  const counts = Object.fromEntries(KINDS.map(({ kind }) => [kind, items.filter((i) => i.kind === kind).length]));
  const shown = items.filter((i) => i.kind === current);

  return (
    <>
      <PageHeader
        title="Bibliothèque"
        subtitle="Presets, looks, prompts et outils du studio. Elle change seulement quand une entrée du Journal est validée."
      />

      <nav aria-label="Catégories">
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface p-1 md:inline-flex">
          {KINDS.map(({ kind, label }) => (
            <Link
              key={kind}
              href={`/bibliotheque?type=${kind}`}
              aria-current={kind === current ? "page" : undefined}
              className={cn(
                "flex min-h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors",
                kind === current ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "text-mute hover:text-fg",
              )}
            >
              {label}
              <span className={cn("text-[11.5px] tabular-nums", kind === current ? "text-mute" : "text-faint")}>
                {counts[kind]}
              </span>
            </Link>
          ))}
        </div>
      </nav>

      {error ? (
        <EmptyState title="Bibliothèque indisponible">Impossible de lire la base. Réessaie dans un instant.</EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title="Rien ici pour l'instant" />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {shown.map((item) => (
            <Link key={item.id} href={`/bibliotheque/${item.id}`} className="group">
              <Card className="flex h-full flex-col gap-3 p-4 transition-colors group-hover:border-line-strong group-hover:bg-raised/40">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[15px]">{item.titre}</h2>
                  {item.lien ? <ExternalLink className="mt-0.5 size-4 shrink-0 text-faint" aria-label="Lien" /> : null}
                </div>
                {item.statut ? <Chip tone={statusTone(item.statut)} className="self-start">{item.statut}</Chip> : null}
                <p className="line-clamp-3 whitespace-pre-line text-[13px] leading-relaxed text-mute">{item.body}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
