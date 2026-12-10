"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Textarea, Input } from "@/components/ui/field";
import { saveBrief, type FormState } from "@/app/(studio)/projets/actions";
import type { Project } from "@/lib/domain";

export function BriefTextForm({ project, locked }: { project: Project; locked: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBrief.bind(null, project.id), {});
  return (
    <form action={action} className="grid gap-4">
      <fieldset disabled={locked} className="grid gap-4">
        <Field label="Finitions" hint="Sols, murs, cuisine, salle de bain, menuiseries… comme écrit par le promoteur.">
          <Textarea name="finitions" defaultValue={project.finitions ?? ""} placeholder="ex. Sol séjour : grès cérame 60×60 beige mat…" />
        </Field>
        <Field label="Faits" hint="Une ligne par fait : surfaces, prix, livraison. Inconnu → [ ] (bloque l'export).">
          <Textarea name="faits" defaultValue={project.faits ?? ""} placeholder={"Séjour : 32 m²\nPrix : [ ]"} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Objectif">
            <Input name="objectif" defaultValue={project.objectif ?? ""} placeholder="ex. Vendre les derniers F3" />
          </Field>
          <Field label="Audience">
            <Input name="audience" defaultValue={project.audience ?? ""} placeholder="ex. MRE, familles" />
          </Field>
        </div>
      </fieldset>
      {!locked ? (
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Enregistrement…" : "Enregistrer"}
          </Button>
          {state.ok && !pending ? <span className="text-[13px] text-ok">Enregistré</span> : null}
        </div>
      ) : null}
      <FormError message={state.error} />
    </form>
  );
}
