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
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-white p-1 md:inline-flex">
          {KINDS.map(({ kind, label }) => (
            <Link
              key={kind}
              href={`/bibliotheque?type=${kind}`}
              aria-current={kind === current ? "page" : undefined}
              className={cn(
                "flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3.5 text-sm font-semibold",
                kind === current ? "bg-acc text-white" : "text-mute hover:bg-slate-50 hover:text-ink",
              )}
            >
              {label}
              <span className={cn("text-xs tabular-nums", kind === current ? "text-white/75" : "text-slate-400")}>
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
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4">
          {shown.map((item) => (
            <Link key={item.id} href={`/bibliotheque/${item.id}`} className="group">
              <Card className="flex h-full flex-col gap-3 p-4 transition-shadow group-hover:border-acc group-hover:shadow-[0_8px_28px_rgb(47_91_255/0.12)]">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[17px]">{item.titre}</h2>
                  {item.lien ? <ExternalLink className="mt-0.5 size-4 shrink-0 text-slate-400" aria-label="Lien" /> : null}
                </div>
                {item.statut ? <Chip tone={statusTone(item.statut)} className="self-start">{item.statut}</Chip> : null}
                <p className="line-clamp-3 whitespace-pre-line text-sm text-mute">{item.body}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
