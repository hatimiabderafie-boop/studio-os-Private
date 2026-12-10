import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { getProject, libraryOptions, listClients } from "@/lib/data";
import { DeleteProject, SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Réglages du projet" };

export default async function ReglagesPage({ params }: PageProps<"/projets/[id]/reglages">) {
  const { id } = await params;
  const [data, clients, { presets, looks }] = await Promise.all([getProject(id), listClients(), libraryOptions()]);
  if (!data) notFound();
  const { project } = data;
  return (
    <div className="grid max-w-3xl gap-5">
      <Link href={`/projets/${id}`} className={buttonClass("ghost", "md", "-ml-3 justify-self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        {project.nom}
      </Link>
      <h1 className="text-[22px] md:text-[24px]">Réglages</h1>
      <SettingsForm project={project} clients={clients} presets={presets} looks={looks} />
      <DeleteProject id={id} nom={project.nom} />
    </div>
  );
}
