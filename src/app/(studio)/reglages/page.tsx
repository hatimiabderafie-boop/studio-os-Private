import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";
import { AgentLogoForm, AgentNameForm } from "./agent-form";

export default async function ReglagesPage() {
  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("agent_name, agent_logo_path").maybeSingle();
  const urls = await signedUrls(supabase, [s?.agent_logo_path]);
  const logoUrl = s?.agent_logo_path ? (urls[s.agent_logo_path] ?? null) : null;
  return (
    <>
      <PageHeader title="Réglages" subtitle="Ton agent personnel : son nom et son logo." />
      <Card className="grid gap-6 p-5 md:max-w-[560px]">
        <AgentNameForm name={s?.agent_name ?? ""} />
        <div className="border-t border-line pt-5">
          <p className="mb-3 text-[13px] text-mute">Logo</p>
          <AgentLogoForm logoUrl={logoUrl} />
        </div>
      </Card>
    </>
  );
}
