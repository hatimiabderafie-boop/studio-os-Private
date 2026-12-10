"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import type { Client } from "@/lib/domain";
import { createClientAction, deleteClientAction, updateClientAction, type ClientFormState } from "./actions";

export function ClientForm({ client }: { client?: Client }) {
  const [state, action, pending] = useActionState<ClientFormState, FormData>(
    client ? updateClientAction.bind(null, client.id) : createClientAction,
    {},
  );
  return (
    <form action={action} className="grid gap-4">
      <Field label="Nom">
        <Input name="nom" required autoFocus={!client} defaultValue={client?.nom ?? ""} placeholder="ex. Groupe Al Omrane" />
      </Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Ville">
          <Input name="ville" defaultValue={client?.ville ?? ""} />
        </Field>
        <Field label="Contact">
          <Input name="contact" defaultValue={client?.contact ?? ""} placeholder="Nom de la personne" />
        </Field>
        <Field label="Téléphone">
          <Input name="telephone" type="tel" inputMode="tel" defaultValue={client?.telephone ?? ""} />
        </Field>
      </div>
      <Field label="Notes">
        <Textarea name="notes" defaultValue={client?.notes ?? ""} className="min-h-[80px]" />
      </Field>
      <FormError message={state.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" size="lg" disabled={pending}>
          {pending ? "Enregistrement…" : client ? "Enregistrer" : "Créer le client"}
        </Button>
        {state.ok && !pending ? <span className="text-[13px] text-ok">Enregistré</span> : null}
      </div>
    </form>
  );
}

export function DeleteClient({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="danger"
      disabled={pending}
      onClick={() => {
        if (confirm("Supprimer ce client ? Ses projets restent, sans client.")) start(() => deleteClientAction(id));
      }}
    >
      Supprimer le client
    </Button>
  );
}
