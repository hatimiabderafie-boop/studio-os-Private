import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Clients & finances" };

export default function ClientsPage() {
  return (
    <>
      <PageHeader title="Clients & finances" />
      <EmptyState title="Aucun client">Les clients, montants et encaissements arrivent en Phase 1.</EmptyState>
    </>
  );
}
