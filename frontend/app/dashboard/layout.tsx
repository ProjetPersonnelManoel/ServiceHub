import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { AutoRefresh } from "@/components/AutoRefresh";
import type { Role } from "@/lib/types";

// roles absent : lien visible par tous
const NAV_LINKS: { href: string; label: string; roles?: Role[] }[] = [
  { href: "/dashboard/requests", label: "Demandes" },
  { href: "/dashboard/proposals", label: "Mes propositions", roles: ["PRESTATAIRE"] },
  { href: "/dashboard/bookings", label: "Mes réservations", roles: ["CLIENT", "PRESTATAIRE"] },
  { href: "/dashboard/bookings", label: "Réservations", roles: ["ADMIN"] },
  { href: "/dashboard/categories", label: "Catégories" },
  { href: "/dashboard/profile", label: "Mon profil" }, // contient le lien "Changer mon mot de passe"
];

// En-tête commun à toutes les pages de l'espace connecté (/dashboard/...)
// Mobile : logo + déconnexion sur la 1re ligne, liens sur la 2e. Écran large : tout sur une ligne
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Même appel que dans les pages : React.cache() évite un 2e aller-retour au backend
  const user = await getCurrentUser();
  const links = NAV_LINKS.filter((link) => !link.roles || (user && link.roles.includes(user.role)));

  return (
    <div className="flex flex-1 flex-col bg-brand-50 dark:bg-brand-950">
      {/* L'élément marquant de l'interface : un en-tête en dégradé émeraude → teal */}
      <header className="bg-linear-to-r from-brand-700 to-brand-alt text-white shadow-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 lg:h-16 lg:flex-nowrap lg:py-0">
          <Link href="/dashboard" className="font-display text-xl font-bold tracking-tight">
            ServiceHub
          </Link>
          <NavLinks links={links.map(({ href, label }) => ({ href, label }))} />
          <LogoutButton />
        </div>
      </header>

      <AutoRefresh />
      <main className="mx-auto w-full max-w-4xl px-4 py-10">{children}</main>
    </div>
  );
}
