import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Projets" };

export default function ProjetsPage() {
  return (
    <>
      <PageHeader
        title="Projets"
        action={
          <Button variant="primary" size="lg" disabled title="Arrive en Phase 1">
            <Plus className="size-5" aria-hidden />
            Nouveau projet
          </Button>
        }
      />
      <EmptyState title="Aucun projet">La création de projet arrive en Phase 1 : brief, plan 2D, finitions et références.</EmptyState>
    </>
  );
}
