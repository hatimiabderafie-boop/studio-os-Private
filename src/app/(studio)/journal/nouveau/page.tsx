import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listProjects } from "@/lib/data";
import { EntryForm } from "./entry-form";

export const metadata: Metadata = { title: "Nouvelle entrée" };

export default async function NouvelleEntreePage() {
  const projects = (await listProjects()).map((p) => ({ id: p.id, nom: p.nom }));
  return (
    <div className="grid max-w-2xl gap-5">
      <Link href="/journal" className={buttonClass("ghost", "md", "-ml-3 justify-self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        Journal
      </Link>
      <h1 className="text-[22px] md:text-[24px]">Nouvelle entrée</h1>
      <Card className="p-4 md:p-6">
        <EntryForm projects={projects} />
      </Card>
    </div>
  );
}
