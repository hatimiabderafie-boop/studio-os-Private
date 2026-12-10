import "server-only";

/**
 * Réveille le worker quand un job est créé : GitHub Actions (GITHUB_DISPATCH_TOKEN) ou Fly.io.
 * Sans aucune des deux configurations : ne fait rien (le job attend dans la file).
 */
export async function wakeWorker(): Promise<boolean> {
  if (process.env.GITHUB_DISPATCH_TOKEN) return wakeGithub();
  return wakeFly();
}

async function wakeGithub(): Promise<boolean> {
  const repo = process.env.GITHUB_REPO || "hatimiabderafie-boop/studio-os-Private";
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/worker.yml/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_DISPATCH_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ ref: "main" }),
      cache: "no-store",
    });
    return res.status === 204;
  } catch {
    return false;
  }
}

async function wakeFly(): Promise<boolean> {
  const token = process.env.FLY_API_TOKEN;
  const app = process.env.FLY_WORKER_APP;
  if (!token || !app) return false;
  const base = `https://api.machines.dev/v1/apps/${encodeURIComponent(app)}/machines`;
  const headers = { Authorization: `Bearer ${token}` };
  try {
    const res = await fetch(base, { headers, cache: "no-store" });
    if (!res.ok) return false;
    const machines = (await res.json()) as { id: string; state: string }[];
    if (machines.some((m) => m.state === "started" || m.state === "starting")) return true;
    const stopped = machines.find((m) => m.state === "stopped" || m.state === "suspended");
    if (!stopped) return false;
    const start = await fetch(`${base}/${stopped.id}/start`, { method: "POST", headers });
    return start.ok;
  } catch {
    return false;
  }
}
