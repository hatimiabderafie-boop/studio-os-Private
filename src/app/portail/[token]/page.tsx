import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/storage";
import { ReviewCard } from "./review-card";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Validation des images", robots: { index: false, follow: false } };

type View = {
  project: string;
  client: string | null;
  expires_at: string;
  shots: { id: string; n: number; scene: string | null; img_path: string; decision: string | null; commentaire: string | null }[];
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-panel px-4 py-4 text-center">
        <p className="font-display text-[15px] font-semibold tracking-[0.18em]">HA REAL ESTATE AGENCY</p>
      </header>
      <main className="mx-auto grid max-w-3xl gap-5 px-4 py-6">{children}</main>
    </div>
  );
}

export default async function PortailPage({ params }: PageProps<"/portail/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f]{48}$/.test(token) ? await supabase.rpc("portal_view", { p_token: token }) : { data: null };
  const view = data as View | null;

  if (!view) {
    return (
      <Shell>
        <div className="rounded-card border border-line bg-surface p-6 text-center">
          <h1 className="text-[18px]">Lien expiré ou invalide</h1>
          <p className="mt-2 text-[14px] text-mute">Demandez un nouveau lien à votre contact HA REAL ESTATE AGENCY.</p>
        </div>
      </Shell>
    );
  }

  const admin = adminClient();
  const urls: Record<string, string> = {};
  if (admin && view.shots.length) {
    const { data: signed } = await admin.storage.from(BUCKET).createSignedUrls(view.shots.map((s) => s.img_path), 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
  }
  const done = view.shots.filter((s) => s.decision === "validé").length;

  return (
    <Shell>
      <div className="grid gap-1 text-center">
        <h1 className="text-[22px]">{view.project}</h1>
        <p className="text-[14px] text-mute">
          Validez chaque image, ou commentez ce qui doit changer. {done}/{view.shots.length} validées.
        </p>
      </div>
      {view.shots.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-6 text-center text-[14px] text-mute">
          Les images ne sont pas encore prêtes.
        </p>
      ) : (
        <ul className="grid gap-4">
          {view.shots.map((s) => (
            <ReviewCard key={s.id} token={token} shot={{ ...s, url: urls[s.img_path] ?? null }} />
          ))}
        </ul>
      )}
      <p className="text-center text-[12px] text-faint">Images non contractuelles.</p>
    </Shell>
  );
}
