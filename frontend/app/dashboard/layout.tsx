import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";

const NAV_LINKS = [
  { href: "/dashboard/requests", label: "Demandes" },
  { href: "/dashboard/categories", label: "Catégories" },
  { href: "/dashboard/password", label: "Mot de passe" },
] as const;

// En-tête commun à toutes les pages de l'espace connecté (/dashboard/...)
// Mobile : logo + déconnexion sur la 1re ligne, liens sur la 2e. Écran large : tout sur une ligne
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:h-16 sm:flex-nowrap sm:py-0">
          <Link href="/dashboard" className="text-base font-semibold tracking-tight">
            ServiceHub
          </Link>
          <nav className="order-last flex w-full items-center gap-5 overflow-x-auto text-sm whitespace-nowrap sm:order-none sm:w-auto sm:flex-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10">{children}</main>
    </div>
  );
}
