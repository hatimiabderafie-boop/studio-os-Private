import type { Metadata } from "next";
import { LogoMark } from "@/components/shell/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function ConnexionPage() {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="grid w-full max-w-[360px] gap-8">
        <div className="grid justify-items-center gap-4 text-center">
          <LogoMark className="size-11" />
          <div>
            <h1 className="text-[22px]">Studio OS</h1>
            <p className="mt-1 text-[13.5px] text-mute">Connexion de l&apos;équipe</p>
          </div>
        </div>
        <div className="rounded-card border border-line bg-surface p-5">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
