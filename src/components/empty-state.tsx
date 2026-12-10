import type { ReactNode } from "react";

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="font-display text-lg font-bold text-ink">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-md text-sm text-mute">{children}</div> : null}
    </div>
  );
}
