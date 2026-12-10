import { signOut } from "@/app/connexion/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function NoAccess({ email }: { email: string }) {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <Card className="grid w-full max-w-sm gap-4 p-6 text-center">
        <h1 className="text-xl">Accès refusé</h1>
        <p className="text-[13.5px] text-mute">
          {email} n&apos;est pas dans l&apos;équipe Studio OS.
        </p>
        <form action={signOut}>
          <Button type="submit" variant="secondary" className="w-full">
            Changer de compte
          </Button>
        </form>
      </Card>
    </div>
  );
}
