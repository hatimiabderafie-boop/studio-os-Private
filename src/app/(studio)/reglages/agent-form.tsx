"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Sparkles } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { browserClient } from "@/lib/supabase/browser";
import { saveAgentName, setAgentLogo, type SettingsState } from "./actions";

export function AgentNameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveAgentName, {});
  return (
    <form action={action} className="grid gap-3">
      <Field label="Nom de l'agent">
        <Input name="agent_name" defaultValue={name} maxLength={40} placeholder="ex. Nour" required />
      </Field>
      <FormError message={state.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        {state.ok && !pending ? <span className="text-[13px] text-ok">Enregistré</span> : null}
      </div>
    </form>
  );
}

export function AgentLogoForm({ logoUrl }: { logoUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function upload(file: File) {
    if (!file.type.startsWith("image/")) return setError("Choisis une image.");
    if (file.size > 5_000_000) return setError("Image trop lourde (5 Mo max).");
    setError(null);
    start(async () => {
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `settings/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await browserClient().storage.from("studio").upload(path, file, { contentType: file.type });
      if (upErr) return setError("Envoi impossible.");
      const res = await setAgentLogo(path);
      if (res.error) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="Logo de l'agent" className="size-16 rounded-xl border border-line object-cover" />
      ) : (
        <span className="grid size-16 place-items-center rounded-xl bg-fg text-bg">
          <Sparkles className="size-7" aria-hidden />
        </span>
      )}
      <div className="grid gap-2">
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("secondary")} disabled={pending} onClick={() => input.current?.click()}>
            <ImagePlus className="size-4" aria-hidden />
            {pending ? "Envoi…" : logoUrl ? "Changer le logo" : "Choisir un logo"}
          </button>
          {logoUrl && (
            <button
              type="button"
              className={buttonClass("ghost")}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await setAgentLogo(null);
                  router.refresh();
                })
              }
            >
              Retirer
            </button>
          )}
        </div>
        <FormError message={error ?? undefined} />
      </div>
    </div>
  );
}
