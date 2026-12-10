import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Journal" };

export default function JournalPage() {
  return (
    <>
      <PageHeader title="Journal" subtitle="Défauts, retours client, idées, outils, veille." />
      <EmptyState title="Journal vide">Chaque défaut ou idée deviendra une entrée ici (Phase 1).</EmptyState>
    </>
  );
}
