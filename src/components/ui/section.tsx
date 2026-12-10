import type { ReactNode } from "react";
import { Card } from "./card";

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card className="grid gap-4 p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px]">{title}</h3>
        {aside}
      </div>
      {children}
    </Card>
  );
}
