"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/env";

export type LoginState = {
  step: "email" | "sent";
  email: string;
  error?: string;
};

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!supabaseConfigured) return { step: "email", email, error: "Serveur pas encore configuré." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { step: "email", email, error: "Email invalide." };
  }

  // Flux « implicit » : le lien de l'email ouvre une session dans n'importe quel navigateur
  // (application Gmail, Safari, app installée), sans dépendre d'un cookie posé ici.
  const supabase = createPlainClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  // Le compte n'est créé que si l'email est dans staff (trigger guard_staff_signup).
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${await siteOrigin()}/auth/confirm` },
  });
  if (error) {
    const unknown = /signup|not allowed|not found|database error|non autorisé/i.test(error.message);
    const rate = /rate|seconds|too many/i.test(error.message);
    return {
      step: "email",
      email,
      error: unknown
        ? "Cet email n'a pas accès à Studio OS."
        : rate
          ? "Trop d'envois. Attends quelques minutes."
          : "Envoi impossible. Réessaie dans une minute.",
    };
  }
  return { step: "sent", email };
}

/** Reçoit la session du lien de l'email et la pose en cookies. */
export async function openSession(accessToken: string, refreshToken: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) return { ok: false as const };
  redirect("/projets");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
