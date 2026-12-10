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
        <MailCheck className="mx-auto size-10 text-fg" strokeWidth={1.5} aria-hidden />
        <p className="text-[14.5px]">
          Email envoyé à <b className="font-semibold">{state.email}</b>.
        </p>
        <p className="text-[13.5px] text-mute">Ouvre-le et clique sur le lien. Tu arrives directement dans Studio OS.</p>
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
      <label className="grid gap-1.5 text-[13px] font-medium text-mute">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          placeholder="nom@exemple.com"
          className="min-h-[46px] w-full rounded-lg border border-line bg-bg px-3.5 text-[16px] text-fg outline-none placeholder:text-faint focus:border-line-strong focus:ring-2 focus:ring-acc/40"
        />
      </label>
      {state.error ? <p role="alert" className="text-[13px] font-medium text-bad">{state.error}</p> : null}
      <Button type="submit" variant="primary" size="lg" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir le lien"}
      </Button>
    </form>
  );
}
