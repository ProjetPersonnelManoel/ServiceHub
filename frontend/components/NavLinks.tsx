"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Liens du menu, avec l'onglet de la page en cours mis en évidence.
// Client Component : seul le navigateur connaît l'URL en cours (usePathname)
export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();

  return (
    <nav className="order-last -mx-1 flex w-full items-center gap-1 overflow-x-auto text-sm whitespace-nowrap sm:order-none sm:mx-0 sm:w-auto sm:flex-1">
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 transition ${
              active
                ? "bg-white font-medium text-brand-800 shadow-sm"
                : "text-brand-50 hover:bg-white/15 hover:text-white"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
