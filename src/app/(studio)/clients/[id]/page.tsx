import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { createClient } from "@/lib/supabase/server";
import { listProjects } from "@/lib/data";
import { fmtMad, livrableLabel, type Client } from "@/lib/domain";
import { ClientForm, DeleteClient } from "../client-form";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: PageProps<"/clients/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const client = data as Client;
  const projects = (await listProjects()).filter((p) => p.client_id === id);

  return (
    <div className="grid max-w-3xl gap-5">
      <Link href="/clients" className={buttonClass("ghost", "md", "-ml-3 justify-self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        Clients
      </Link>
      <h1 className="text-[22px] md:text-[24px]">{client.nom}</h1>
      <Card className="p-4 md:p-6">
        <ClientForm client={client} />
      </Card>
      <section className="grid gap-2">
        <h2 className="text-[15px]">Projets</h2>
        {projects.length === 0 ? (
          <p className="text-[13px] text-mute">Aucun projet pour ce client.</p>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {projects.map((p) => (
              <Link key={p.id} href={`/projets/${p.id}`} className="flex min-h-[56px] items-center gap-3 px-4 py-2.5 hover:bg-raised/50">
                <div className="grid min-w-0 flex-1 gap-1">
                  <span className="truncate text-[14px] font-medium">{p.nom}</span>
                  <Chip className="justify-self-start">{livrableLabel(p.livrable)}</Chip>
                </div>
                <span className="text-[13px] tabular-nums text-mute">{fmtMad(p.montant)}</span>
                <ChevronRight className="size-4 text-faint" aria-hidden />
              </Link>
            ))}
          </Card>
        )}
      </section>
      <div>
        <DeleteClient id={id} />
      </div>
    </div>
  );
}
