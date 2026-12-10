"use client";

import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendLink, type LoginState } from "./actions";

const initial: LoginState = { step: "email", email: "" };

export function LoginForm() {
  const [state, action, pending] = useActionState(sendLink, initial);

  if (state.step === "sent") {
    return (
      <div className="grid gap-4 text-center">
        <MailCheck className="mx-auto size-12 text-acc" aria-hidden />
        <p className="text-[15px]">
          Email envoyé à <b>{state.email}</b>.
        </p>
        <p className="text-sm text-mute">Ouvre-le et clique sur le lien. Tu arrives directement dans Studio OS.</p>
        <form action={action}>
          <input type="hidden" name="email" value={state.email} />
          <Button type="submit" variant="ghost" disabled={pending} className="w-full">
            Renvoyer l&apos;email
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-semibold">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          placeholder="nom@exemple.com"
          className="min-h-[52px] w-full rounded-[10px] border border-line bg-white px-4 text-[16px] outline-none focus:border-acc focus:ring-3 focus:ring-acc/15"
        />
      </label>
      {state.error ? <p role="alert" className="text-sm font-medium text-bad">{state.error}</p> : null}
      <Button type="submit" variant="primary" size="lg" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir le lien"}
      </Button>
    </form>
  );
}
