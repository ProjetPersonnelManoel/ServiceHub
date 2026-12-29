"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/requestFormat";
import type { AppNotification } from "@/lib/types";

// Une notification : cliquer la marque comme lue et ouvre la page concernée
export function NotificationItem({ notification: n }: { notification: AppNotification }) {
  const router = useRouter();
  const body = (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-accent-400"}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className={n.isRead ? "font-medium" : "font-semibold"}>
            {n.title}
            {!n.isRead && <span className="sr-only"> (non lue)</span>}
          </p>
          <p className="text-xs text-zinc-500">{formatDateTime(n.createdAt)}</p>
        </div>
        {n.content && (
          <p className={`mt-0.5 text-sm ${n.isRead ? "text-zinc-600 dark:text-brand-100/70" : "text-zinc-900 dark:text-brand-50"}`}>
            {n.content}
          </p>
        )}
      </div>
    </div>
  );

  const style = `block rounded-2xl border p-4 transition ${
    n.isRead
      ? "border-brand-100 bg-white dark:border-brand-800/60 dark:bg-brand-900/30"
      : "border-brand-300 bg-brand-50/60 dark:border-brand-600 dark:bg-brand-900/60"
  }`;

  if (!n.link) return <div className={style}>{body}</div>;

  return (
    <Link
      href={n.link}
      // On enregistre la lecture AVANT d'ouvrir la page : les compteurs y sont déjà à jour.
      // (Ctrl+clic / nouvel onglet : lien normal, la notification reste non lue)
      onClick={async (e) => {
        if (n.isRead || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        await apiFetch(`/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
        router.push(n.link!);
        // Le menu (layout) n'est pas rechargé par une navigation : on le rafraîchit pour son compteur
        router.refresh();
      }}
      className={`${style} hover:border-brand-400`}
    >
      {body}
    </Link>
  );
}
