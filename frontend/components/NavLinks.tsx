"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Liens du menu, avec l'onglet de la page en cours mis en évidence.
// Client Component : seul le navigateur connaît l'URL en cours (usePathname)
// badge : nombre affiché à côté du lien (messages non lus), masqué à 0
export function NavLinks({ links }: { links: { href: string; label: string; badge?: number }[] }) {
  const pathname = usePathname();

  return (
    // Mobile : les liens passent à la ligne au lieu d'être coupés au bord de l'écran.
    // À partir de lg (1024 px), tout tient sur une seule ligne dans l'en-tête
    <nav className="order-last -mx-1 flex w-full flex-wrap items-center gap-1 text-sm lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:flex-nowrap lg:whitespace-nowrap">
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 transition lg:px-2.5 ${
              active
                ? "bg-white font-medium text-brand-800 shadow-sm"
                : "text-brand-50 hover:bg-white/15 hover:text-white"
            }`}
          >
            {link.label}
            {!!link.badge && (
              <span
                className="ml-1.5 rounded-full bg-accent-400 px-1.5 py-0.5 text-xs font-semibold text-zinc-900"
                aria-label={`${link.badge} non lu${link.badge > 1 ? "s" : ""}`}
              >
                {link.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
