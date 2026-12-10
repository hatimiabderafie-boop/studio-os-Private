"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { sendCode, verifyCode, type LoginState } from "./actions";

const initial: LoginState = { step: "email", email: "" };

const inputClass =
  "min-h-[52px] w-full rounded-[10px] border border-line bg-white px-4 text-[16px] outline-none focus:border-acc focus:ring-3 focus:ring-acc/15";

export function LoginForm() {
  const [state, action, pending] = useActionState(
    (prev: LoginState, form: FormData) =>
      form.get("intent") === "code" ? verifyCode(prev, form) : sendCode(prev, form),
    initial,
  );

  if (state.step === "code") {
    return (
      <form action={action} className="grid gap-4">
        <input type="hidden" name="intent" value="code" />
        <p className="text-sm text-mute">
          Code envoyé à <b className="text-ink">{state.email}</b>. Tape-le ici, ou clique sur le lien de l&apos;email.
        </p>
        <label className="grid gap-1.5 text-sm font-semibold">
          Code
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={10}
            placeholder="123456"
            className={`${inputClass} text-center font-display text-2xl tracking-[0.3em]`}
          />
        </label>
        {state.error ? <p role="alert" className="text-sm font-medium text-bad">{state.error}</p> : null}
        <Button type="submit" variant="primary" size="lg" disabled={pending}>
          {pending ? "Vérification…" : "Entrer"}
        </Button>
      </form>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="intent" value="email" />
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
          className={inputClass}
        />
      </label>
      {state.error ? <p role="alert" className="text-sm font-medium text-bad">{state.error}</p> : null}
      <Button type="submit" variant="primary" size="lg" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir le code"}
      </Button>
    </form>
  );
}
