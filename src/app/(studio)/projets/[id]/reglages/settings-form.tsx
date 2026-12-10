"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Segmented, Textarea } from "@/components/ui/field";
import { Section } from "@/components/ui/section";
import { ProjectCoreFields, ProjectExtraFields } from "@/components/projects/project-form-fields";
import type { Client } from "@/lib/domain";
import type { ProjectRow } from "@/lib/data";
import { deleteProject, updateProject, type FormState } from "../../actions";

export function SettingsForm({
  project,
  clients,
  presets,
  looks,
}: {
  project: ProjectRow;
  clients: Client[];
  presets: string[];
  looks: string[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProject.bind(null, project.id), {});
  return (
    <form action={action} className="grid gap-4">
      <Section title="Projet">
        <div className="grid gap-5">
          <ProjectCoreFields clients={clients} project={project} />
          <ProjectExtraFields project={project} presets={presets} looks={looks} />
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-line px-3">
            <span className="grid">
              <span className="text-[14px] font-medium">Mode test</span>
              <span className="text-[12px] text-faint">Modèles les moins chers (images 1K, clips 720p).</span>
            </span>
            <input type="checkbox" name="test" defaultChecked={project.test} className="size-5 accent-acc" />
          </label>
        </div>
      </Section>
      <Section title="Finances">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Montant">
            <Input name="montant" inputMode="decimal" defaultValue={project.montant ?? ""} placeholder="DH" />
          </Field>
          <Field label="Taxe">
            <Segmented
              name="taxe"
              defaultValue={project.taxe ?? "HT"}
              options={[
                { value: "HT", label: "HT" },
                { value: "TTC", label: "TTC" },
              ]}
            />
          </Field>
          <Field label="Encaissé">
            <Input name="encaisse" inputMode="decimal" defaultValue={project.encaisse ?? 0} placeholder="DH" />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea name="notes" defaultValue={project.notes ?? ""} className="min-h-[80px]" />
        </Field>
      </Section>
      <FormError message={state.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" size="lg" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        {state.ok && !pending ? <span className="text-[13px] text-ok">Enregistré</span> : null}
      </div>
    </form>
  );
}

export function DeleteProject({ id, nom }: { id: string; nom: string }) {
  const [confirm, setConfirm] = useState("");
  const [pending, start] = useTransition();
  return (
    <Section title="Supprimer le projet">
      <p className="text-[13px] text-mute">
        Supprime le projet, ses fichiers et son historique. Tape <b className="text-fg">{nom}</b> pour confirmer.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Nom du projet" />
        <Button variant="danger" disabled={confirm !== nom || pending} onClick={() => start(() => deleteProject(id))}>
          {pending ? "Suppression…" : "Supprimer"}
        </Button>
      </div>
    </Section>
  );
}
