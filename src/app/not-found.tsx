import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-4 text-center">
      <div className="grid gap-4">
        <h1 className="text-2xl">Page introuvable</h1>
        <Link href="/projets" className={buttonClass("primary", "lg")}>Retour aux projets</Link>
      </div>
    </div>
  );
}
