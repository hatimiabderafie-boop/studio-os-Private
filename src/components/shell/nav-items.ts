import { BookOpen, FolderKanban, NotebookPen, Wallet, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/projets", label: "Projets", short: "Projets", icon: FolderKanban },
  { href: "/bibliotheque", label: "Bibliothèque", short: "Biblio", icon: BookOpen },
  { href: "/journal", label: "Journal", short: "Journal", icon: NotebookPen },
  { href: "/clients", label: "Clients & finances", short: "Clients", icon: Wallet },
];
