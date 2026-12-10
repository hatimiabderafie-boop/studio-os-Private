import { Field, Input, Segmented, Select } from "@/components/ui/field";
import { FORMATS, LIVRABLES, type Client, type Project } from "@/lib/domain";

/** Champs communs : création et réglages du projet. */
export function ProjectCoreFields({
  clients,
  project,
  autoFocus,
}: {
  clients: Client[];
  project?: Partial<Project>;
  autoFocus?: boolean;
}) {
  return (
    <>
      <Field label="Nom du projet">
        <Input name="nom" required autoFocus={autoFocus} defaultValue={project?.nom ?? ""} placeholder="ex. Résidence Al Manar — F3" />
      </Field>
      <Field label="Livrable">
        <Segmented
          name="livrable"
          defaultValue={project?.livrable ?? "walkthrough"}
          options={LIVRABLES.map((l) => ({ value: l.value, label: l.label }))}
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Client">
          <Select name="client_id" defaultValue={project?.client_id ?? ""}>
            <option value="">— Aucun —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ou nouveau client" hint="Remplace le choix à gauche.">
          <Input name="nouveau_client" placeholder="Nom du client" />
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Plafond de crédits" hint="Aucune génération au-delà. Avertissement à 80 %.">
          <Input
            name="plafond"
            required
            inputMode="decimal"
            defaultValue={project?.plafond != null ? String(project.plafond) : ""}
            placeholder="ex. 200"
          />
        </Field>
        <Field label="Format">
          <Segmented name="format" defaultValue={project?.format ?? "16:9"} options={FORMATS.map((f) => ({ value: f, label: f }))} />
        </Field>
      </div>
    </>
  );
}

export function ProjectExtraFields({
  project,
  presets,
  looks,
}: {
  project?: Partial<Project>;
  presets: string[];
  looks: string[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label="Ville">
        <Input name="ville" defaultValue={project?.ville ?? ""} placeholder="ex. Marrakech" />
      </Field>
      <Field label="Preset">
        <Select name="preset" defaultValue={project?.preset ?? ""}>
          <option value="">— Plus tard —</option>
          {presets.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </Field>
      <Field label="Look">
        <Select name="look" defaultValue={project?.look ?? ""}>
          <option value="">— Plus tard —</option>
          {looks.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
