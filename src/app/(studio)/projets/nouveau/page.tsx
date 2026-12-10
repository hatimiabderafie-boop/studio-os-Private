import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { libraryOptions, listClients } from "@/lib/data";
import { NewProjectForm } from "./new-project-form";

export const metadata: Metadata = { title: "Nouveau projet" };

export default async function NouveauProjetPage() {
  const [clients, { presets, looks }] = await Promise.all([listClients(), libraryOptions()]);
  return (
    <div className="grid max-w-2xl gap-5">
      <Link href="/projets" className={buttonClass("ghost", "md", "-ml-3 justify-self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        Projets
      </Link>
      <h1 className="text-[22px] md:text-[24px]">Nouveau projet</h1>
      <Card className="p-4 md:p-6">
        <NewProjectForm clients={clients} presets={presets} looks={looks} />
      </Card>
    </div>
  );
}
