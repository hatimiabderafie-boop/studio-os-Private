import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { KINDS, statusTone, type LibraryItem } from "@/lib/library/kinds";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { buttonClass } from "@/components/ui/button";

export default async function LibraryItemPage({ params }: PageProps<"/bibliotheque/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("library")
    .select("id, kind, titre, statut, body, lien, ordre")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const item = data as LibraryItem;
  const kindLabel = KINDS.find((k) => k.kind === item.kind)?.label ?? item.kind;

  return (
    <>
      <Link href={`/bibliotheque?type=${item.kind}`} className={buttonClass("ghost", "md", "-ml-3 self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        {kindLabel}
      </Link>
      <Card className="grid max-w-3xl gap-4 p-5 md:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="blue">{kindLabel}</Chip>
          {item.statut ? <Chip tone={statusTone(item.statut)}>{item.statut}</Chip> : null}
        </div>
        <h1 className="text-[clamp(24px,3vw,30px)]">{item.titre}</h1>
        <div className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{item.body}</div>
        {item.lien ? (
          <a href={item.lien} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", "self-start")}>
            <ExternalLink className="size-4" aria-hidden />
            Ouvrir le lien
          </a>
        ) : null}
      </Card>
    </>
  );
}
