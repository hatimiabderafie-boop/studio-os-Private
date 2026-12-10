"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";

export type LoginState = {
  step: "email" | "code";
  email: string;
  error?: string;
};

function cleanEmail(v: FormDataEntryValue | null) {
  return String(v ?? "").trim().toLowerCase();
}

export async function sendCode(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = cleanEmail(form.get("email"));
  if (!supabaseConfigured) return { step: "email", email, error: "Serveur pas encore configuré." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { step: "email", email, error: "Email invalide." };
  }
  const supabase = await createClient();
  // Le compte est créé à la première connexion, uniquement si l'email est dans staff :
  // le trigger guard_staff_signup refuse tout autre email.
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) {
    const unknown = /signup|not allowed|not found|database error|non autorisé/i.test(error.message);
    return {
      step: "email",
      email,
      error: unknown ? "Cet email n'a pas accès à Studio OS." : "Envoi impossible. Réessaie dans une minute.",
    };
  }
  return { step: "code", email };
}

export async function verifyCode(prev: LoginState, form: FormData): Promise<LoginState> {
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  if (token.length < 6) return { ...prev, error: "Le code fait au moins 6 chiffres." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: prev.email, token, type: "email" });
  if (error) return { ...prev, error: "Code faux ou expiré." };
  redirect("/projets");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
