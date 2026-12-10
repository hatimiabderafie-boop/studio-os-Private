"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { openSession } from "@/app/connexion/actions";

/** Le lien de l'email arrive avec #access_token=…&refresh_token=… (flux implicit). */
export function Confirm() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function run() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const access = hash.get("access_token");
      const refresh = hash.get("refresh_token");
      history.replaceState(null, "", window.location.pathname);
      const result = access && refresh ? await openSession(access, refresh) : { ok: false };
      if (result && !result.ok) setFailed(true);
    }
    void run();
  }, []);

  if (failed) {
    return (
      <>
        <h1 className="text-xl">Lien expiré ou déjà utilisé</h1>
        <p className="text-[13.5px] text-mute">Demande un nouveau lien.</p>
        <Link href="/connexion" className={buttonClass("primary", "lg")}>
          Nouveau lien
        </Link>
      </>
    );
  }
  return <p className="py-6 text-mute">Connexion…</p>;
}
