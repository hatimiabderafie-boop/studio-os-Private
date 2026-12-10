import type { ReactNode } from "react";

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-14 text-center">
      <p className="font-display text-[15px] font-semibold text-fg">{title}</p>
      {children ? <div className="mx-auto mt-1.5 max-w-md text-[13.5px] text-mute">{children}</div> : null}
    </div>
  );
}
