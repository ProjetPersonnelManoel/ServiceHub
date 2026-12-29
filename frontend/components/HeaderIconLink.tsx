"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface HeaderIconLinkProps {
  href: string;
  // Nom lu par les lecteurs d'écran et affiché au survol ("Messages", "Notifications")
  label: string;
  // Compteur de non lus (masqué à 0)
  unread: number;
  // Accord de "non lu" : "Notifications (2 non lues)", "Messages (2 non lus)"
  feminine?: boolean;
  children: ReactNode; // l'icône (SVG)
}

// Icône du menu avec un compteur : messages, notifications
export function HeaderIconLink({ href, label, unread, feminine = false, children }: HeaderIconLinkProps) {
  const active = usePathname() === href;
  const fullLabel = unread > 0 ? `${label} (${unread} non lu${feminine ? "e" : ""}${unread > 1 ? "s" : ""})` : label;

  return (
    <Link
      href={href}
      aria-label={fullLabel}
      title={fullLabel}
      aria-current={active ? "page" : undefined}
      className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
        active ? "bg-white/20" : "hover:bg-white/10"
      }`}
    >
      {children}
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-accent-400 px-1 text-center text-[11px] leading-5 font-semibold text-zinc-900">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  className: "h-5 w-5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function BellIcon() {
  return (
    <svg {...ICON}>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function ChatIcon() {
  return (
    <svg {...ICON}>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" />
    </svg>
  );
}
