import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
      <div>
        <h1 className="text-[22px] md:text-[24px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[13.5px] text-mute">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
