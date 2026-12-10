import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ClientForm } from "../client-form";

export const metadata: Metadata = { title: "Nouveau client" };

export default function NouveauClientPage() {
  return (
    <div className="grid max-w-2xl gap-5">
      <Link href="/clients" className={buttonClass("ghost", "md", "-ml-3 justify-self-start")}>
        <ArrowLeft className="size-4" aria-hidden />
        Clients
      </Link>
      <h1 className="text-[22px] md:text-[24px]">Nouveau client</h1>
      <Card className="p-4 md:p-6">
        <ClientForm />
      </Card>
    </div>
  );
}
