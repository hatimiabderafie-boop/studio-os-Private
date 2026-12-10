"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV } from "./nav-items";
import { Logo } from "./logo";
import { signOut } from "@/app/connexion/actions";

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(href + "/");
}

/** Menu latéral (PC). */
export function Sidebar({ email }: { email: string }) {
  const isActive = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-6 border-r border-line bg-panel px-3 py-4 md:flex">
      <Logo />
      <nav className="flex flex-col gap-0.5" aria-label="Menu principal">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "flex min-h-[36px] items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium transition-colors",
              isActive(href) ? "bg-raised text-fg" : "text-mute hover:bg-raised/60 hover:text-fg",
            )}
          >
            <Icon className="size-[17px] shrink-0" strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto grid gap-1 border-t border-line pt-3">
        <p className="truncate px-2.5 text-[12px] text-faint" title={email}>
          {email}
        </p>
        <Link
          href="/reglages"
          aria-current={isActive("/reglages") ? "page" : undefined}
          className={cn(
            "flex min-h-[36px] items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium",
            isActive("/reglages") ? "bg-raised text-fg" : "text-mute hover:bg-raised/60 hover:text-fg",
          )}
        >
          <Settings className="size-[17px]" strokeWidth={1.75} aria-hidden />
          Réglages
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-[36px] w-full items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium text-mute hover:bg-raised/60 hover:text-fg"
          >
            <LogOut className="size-[17px]" strokeWidth={1.75} aria-hidden />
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
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {NAV.map(({ href, short, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={cn(
            "flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-medium",
            isActive(href) ? "text-fg" : "text-faint",
          )}
        >
          <Icon className="size-[20px]" strokeWidth={isActive(href) ? 2.1 : 1.75} aria-hidden />
          {short}
        </Link>
      ))}
    </nav>
  );
}

/** En-tête compact (téléphone). */
export function MobileTop({ email }: { email: string }) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-panel/95 px-3 py-2 pt-[max(8px,env(safe-area-inset-top))] backdrop-blur md:hidden">
      <Logo />
      <div className="flex items-center">
      <Link href="/reglages" aria-label="Réglages" className="grid size-10 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg">
        <Settings className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </Link>
      <form action={signOut}>
        <button
          type="submit"
          aria-label={`Déconnexion (${email})`}
          className="grid size-10 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg"
        >
          <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
      </form>
      </div>
    </header>
  );
}
