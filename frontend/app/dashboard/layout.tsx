import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { getInbox } from "@/lib/messages";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { AutoRefresh } from "@/components/AutoRefresh";
import type { Role } from "@/lib/types";

// roles absent : lien visible par tous
const NAV_LINKS: { href: string; label: string; roles?: Role[] }[] = [
  { href: "/dashboard/requests", label: "Demandes" },
  // Libellés courts : le menu du prestataire (6 liens) doit tenir sur une ligne dans 896 px
  { href: "/dashboard/proposals", label: "Propositions", roles: ["PRESTATAIRE"] },
  { href: "/dashboard/bookings", label: "Réservations" }, // les siennes, ou toutes pour l'admin
  { href: "/dashboard/messages", label: "Messages", roles: ["CLIENT", "PRESTATAIRE"] },
  { href: "/dashboard/categories", label: "Catégories" },
  { href: "/dashboard/profile", label: "Mon profil" }, // contient le lien "Changer mon mot de passe"
];

// En-tête commun à toutes les pages de l'espace connecté (/dashboard/...)
// Mobile : logo + déconnexion sur la 1re ligne, liens sur la 2e. Écran large : tout sur une ligne
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Même appel que dans les pages : React.cache() évite un 2e aller-retour au backend
  const user = await getCurrentUser();
  const links = NAV_LINKS.filter((link) => !link.roles || (user && link.roles.includes(user.role)));
  // Badge "Messages" : nombre de messages non lus (0 en cas d'erreur, le menu doit toujours s'afficher)
  const unread =
    user && user.role !== "ADMIN" ? await getInbox().then((i) => i.unreadTotal, () => 0) : 0;

  return (
    <div className="flex flex-1 flex-col bg-brand-50 dark:bg-brand-950">
      {/* L'élément marquant de l'interface : un en-tête en dégradé émeraude → teal */}
      <header className="bg-linear-to-r from-brand-700 to-brand-alt text-white shadow-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 lg:h-16 lg:flex-nowrap lg:py-0">
          <Link href="/dashboard" className="font-display text-xl font-bold tracking-tight">
            ServiceHub
          </Link>
          <NavLinks
            links={links.map(({ href, label }) => ({
              href,
              label,
              badge: href === "/dashboard/messages" ? unread : undefined,
            }))}
          />
          <LogoutButton />
        </div>
      </header>

      <AutoRefresh />
      <main className="mx-auto w-full max-w-4xl px-4 py-10">{children}</main>
    </div>
  );
}
