import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { BottomBar, MobileTop, Sidebar } from "@/components/shell/sidebar";
import { NoAccess } from "@/components/shell/no-access";
import { AgentPanel } from "@/components/agent/agent-panel";
import { signedUrls } from "@/lib/storage";

// Pages privées : toujours rendues à la demande (jamais en cache statique).
export const dynamic = "force-dynamic";

export default async function StudioLayout({ children }: LayoutProps<"/">) {
  if (!supabaseConfigured) redirect("/connexion");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  if (!data?.claims) redirect("/connexion");

  const { data: staff } = await supabase.rpc("is_staff");
  if (!staff) return <NoAccess email={email} />;

  const { data: settings } = await supabase.from("settings").select("agent_name, agent_logo_path").maybeSingle();
  const logo = settings?.agent_logo_path ?? null;
  const urls = await signedUrls(supabase, [logo]);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <Sidebar email={email} />
      <MobileTop email={email} />
      <main className="mx-auto flex w-full max-w-[1200px] min-w-0 flex-1 flex-col gap-5 px-4 pt-5 pb-28 md:px-10 md:pt-8 md:pb-16">
        {children}
      </main>
      <BottomBar />
      <AgentPanel name={settings?.agent_name?.trim() || "Agent"} logoUrl={logo ? (urls[logo] ?? null) : null} />
    </div>
  );
}
