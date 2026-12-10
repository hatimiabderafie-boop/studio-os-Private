"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV } from "./nav-items";
import { Logo } from "./logo";
import { signOut } from "@/app/connexion/actions";

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(href + "/");
}

/** Menu latéral sombre (PC). */
export function Sidebar({ email }: { email: string }) {
  const isActive = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-6 bg-side px-3.5 py-5 text-slate-300 md:flex">
      <Logo />
      <nav className="flex flex-col gap-0.5" aria-label="Menu principal">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "flex min-h-[42px] items-center gap-3 rounded-[10px] px-3 text-[14.5px] font-medium transition-colors",
              isActive(href) ? "bg-acc text-white" : "hover:bg-side-hover hover:text-white",
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto grid gap-2 border-t border-white/10 pt-4">
        <p className="truncate px-2 text-xs text-slate-400" title={email}>
          {email}
        </p>
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-[40px] w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-slate-300 hover:bg-side-hover hover:text-white"
          >
            <LogOut className="size-[18px]" aria-hidden />
            Déconnexion
          </button>
        </form>
      </div>
    </aside>
  );
}

/** Barre d'onglets en bas (téléphone). */
export function BottomBar() {
  const isActive = useActive();
  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/10 bg-side pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV.map(({ href, short, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={cn(
            "flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold",
            isActive(href) ? "text-white" : "text-slate-400",
          )}
        >
          <span className={cn("grid h-7 w-12 place-items-center rounded-full", isActive(href) && "bg-acc")}>
            <Icon className="size-[19px]" aria-hidden />
          </span>
          {short}
        </Link>
      ))}
    </nav>
  );
}

/** En-tête compact (téléphone). */
export function MobileTop({ email }: { email: string }) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-side px-3 py-2.5 pt-[max(10px,env(safe-area-inset-top))] md:hidden">
      <Logo />
      <form action={signOut}>
        <button type="submit" aria-label={`Déconnexion (${email})`} className="grid size-10 place-items-center rounded-[10px] text-slate-300 hover:bg-side-hover">
          <LogOut className="size-[18px]" aria-hidden />
        </button>
      </form>
    </header>
  );
}
