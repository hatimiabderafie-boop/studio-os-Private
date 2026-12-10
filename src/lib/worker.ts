import "server-only";

/**
 * Réveille le worker Fly.io (API Machines) quand un job est créé.
 * Sans FLY_API_TOKEN / FLY_WORKER_APP : ne fait rien (le job attend dans la file).
 */
export async function wakeWorker(): Promise<boolean> {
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
