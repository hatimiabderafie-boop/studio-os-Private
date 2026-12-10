"use client";

import { useActionState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { ProjectCoreFields, ProjectExtraFields } from "@/components/projects/project-form-fields";
import type { Client } from "@/lib/domain";
import { createProject, type FormState } from "../actions";

export function NewProjectForm({ clients, presets, looks }: { clients: Client[]; presets: string[]; looks: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createProject, {});
  return (
    <form action={action} className="grid gap-5">
      <ProjectCoreFields clients={clients} autoFocus />
      <details className="group rounded-lg border border-line">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-3 text-[13.5px] font-medium text-mute hover:text-fg">
          Ville, preset, look
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-line p-3">
          <ProjectExtraFields presets={presets} looks={looks} />
        </div>
      </details>
      <FormError message={state.error} />
      <Button type="submit" variant="primary" size="lg" disabled={pending} className="w-full md:w-auto md:justify-self-start">
        {pending ? "Création…" : "Créer le projet"}
      </Button>
      <p className="text-[12px] text-faint">Le mode test (modèles les moins chers) est activé sur chaque nouveau projet.</p>
    </form>
  );
}
