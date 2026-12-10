"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Segmented, Select, Textarea } from "@/components/ui/field";
import { JOURNAL_TYPES } from "@/lib/domain";
import { createEntry, type JournalFormState } from "../actions";

export function EntryForm({ projects }: { projects: { id: string; nom: string }[] }) {
  const [state, action, pending] = useActionState<JournalFormState, FormData>(createEntry, {});
  return (
    <form action={action} className="grid gap-4">
      <Field label="Type">
        <Segmented name="type" defaultValue="défaut" options={JOURNAL_TYPES.map((t) => ({ value: t, label: t }))} />
      </Field>
      <Field label="Quoi ?">
        <Textarea name="texte" required autoFocus placeholder="ex. Image 4 : le carrelage de la cuisine ne correspond pas à la référence." />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Cause">
          <Input name="cause" placeholder="Si connue" />
        </Field>
        <Field label="Action proposée">
          <Input name="action" placeholder="ex. Ajouter la référence en image 2" />
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Projet">
          <Select name="project_id" defaultValue="">
            <option value="">— Aucun —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Section AV-WF-01">
          <Input name="section" placeholder="ex. §8.2" />
        </Field>
        <Field label="Lien">
          <Input name="lien" type="url" placeholder="https://" />
        </Field>
      </div>
      <FormError message={state.error} />
      <Button type="submit" variant="primary" size="lg" disabled={pending} className="w-full md:w-auto md:justify-self-start">
        {pending ? "Enregistrement…" : "Ajouter au journal"}
      </Button>
    </form>
  );
}
