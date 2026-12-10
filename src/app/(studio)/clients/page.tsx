import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listClients, listProjects } from "@/lib/data";
import { fmtMad } from "@/lib/domain";

export const metadata: Metadata = { title: "Clients & finances" };

export default async function ClientsPage() {
  const [clients, projects] = await Promise.all([listClients(), listProjects()]);
  const billed = projects.filter((p) => p.montant != null);
  const total = billed.reduce((s, p) => s + Number(p.montant), 0);
  const paid = projects.reduce((s, p) => s + Number(p.encaisse ?? 0), 0);

  const byClient = new Map<string, { n: number; montant: number; encaisse: number }>();
  for (const p of projects) {
    if (!p.client_id) continue;
    const c = byClient.get(p.client_id) ?? { n: 0, montant: 0, encaisse: 0 };
    c.n++;
    c.montant += Number(p.montant ?? 0);
    c.encaisse += Number(p.encaisse ?? 0);
    byClient.set(p.client_id, c);
  }

  return (
    <>
      <PageHeader
        title="Clients & finances"
        action={
          <Link href="/clients/nouveau" className={buttonClass("primary", "lg")}>
            <Plus className="size-[18px]" aria-hidden />
            Nouveau client
          </Link>
        }
      />

      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {[
          { label: "Facturé", value: fmtMad(total) },
          { label: "Encaissé", value: fmtMad(paid) },
          { label: "Reste", value: fmtMad(total - paid), tone: total - paid > 0 ? "text-warn" : "text-fg" },
        ].map((k) => (
          <Card key={k.label} className="grid gap-1 p-3 md:p-4">
            <span className="text-[12px] text-mute">{k.label}</span>
            <span className={`font-display text-[17px] font-semibold tabular-nums md:text-[22px] ${k.tone ?? "text-fg"}`}>{k.value}</span>
          </Card>
        ))}
      </div>

      <section className="grid gap-2">
        <h2 className="text-[15px]">Clients</h2>
        {clients.length === 0 ? (
          <EmptyState title="Aucun client">Un client peut aussi être créé depuis un nouveau projet.</EmptyState>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {clients.map((c) => {
              const s = byClient.get(c.id);
              return (
                <Link key={c.id} href={`/clients/${c.id}`} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 hover:bg-raised/50">
                  <div className="grid min-w-0 flex-1">
                    <span className="truncate text-[14px] font-medium">{c.nom}</span>
                    <span className="truncate text-[12.5px] text-mute">
                      {[c.ville, c.contact, `${s?.n ?? 0} projet${(s?.n ?? 0) > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <div className="hidden text-right text-[13px] tabular-nums sm:grid">
                    <span>{fmtMad(s?.montant ?? 0)}</span>
                    <span className="text-[12px] text-mute">reste {fmtMad((s?.montant ?? 0) - (s?.encaisse ?? 0))}</span>
                  </div>
                  <ChevronRight className="size-4 text-faint" aria-hidden />
                </Link>
              );
            })}
          </Card>
        )}
      </section>

      {billed.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="text-[15px]">Projets facturés</h2>
          <Card className="divide-y divide-line overflow-hidden">
            {billed.map((p) => (
              <Link key={p.id} href={`/projets/${p.id}/reglages`} className="flex min-h-[56px] items-center gap-3 px-4 py-2.5 hover:bg-raised/50">
                <div className="grid min-w-0 flex-1">
                  <span className="truncate text-[14px] font-medium">{p.nom}</span>
                  <span className="truncate text-[12.5px] text-mute">{p.client?.nom ?? "Sans client"}</span>
                </div>
                <div className="grid text-right text-[13px] tabular-nums">
                  <span>
                    {fmtMad(Number(p.montant))} <span className="text-faint">{p.taxe}</span>
                  </span>
                  <span className={Number(p.montant) - Number(p.encaisse) > 0 ? "text-[12px] text-warn" : "text-[12px] text-ok"}>
                    {Number(p.montant) - Number(p.encaisse) > 0 ? `reste ${fmtMad(Number(p.montant) - Number(p.encaisse))}` : "payé"}
                  </span>
                </div>
              </Link>
            ))}
          </Card>
        </section>
      ) : null}
    </>
  );
}
