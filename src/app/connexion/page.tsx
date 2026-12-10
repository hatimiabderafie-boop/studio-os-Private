import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function ConnexionPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-side p-4">
      <div className="grid w-full max-w-sm gap-6">
        <div className="flex items-center justify-center gap-3 font-display text-2xl font-bold text-white">
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-acc to-vio" aria-hidden>
            <svg viewBox="0 0 20 20" className="size-5" fill="white">
              <rect x="2" y="11" width="3" height="7" rx="1" />
              <rect x="6.5" y="8" width="3" height="10" rx="1" />
              <rect x="11" y="5" width="3" height="13" rx="1" />
              <rect x="15.5" y="2" width="3" height="16" rx="1" />
            </svg>
          </span>
          Studio OS
        </div>
        <Card className="grid gap-5 p-6">
          <h1 className="text-xl">Connexion</h1>
          <LoginForm />
        </Card>
      </div>
    </div>
  );
}
