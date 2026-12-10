import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { Confirm } from "./confirm";

export const metadata: Metadata = { title: "Connexion" };

export default function ConfirmPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-side p-4">
      <Card className="grid w-full max-w-sm gap-4 p-6 text-center">
        <Confirm />
      </Card>
    </div>
  );
}
