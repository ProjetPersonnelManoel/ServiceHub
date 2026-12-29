import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getNotifications } from "@/lib/notifications";
import { MarkAllReadButton } from "./MarkAllReadButton";
import { NotificationItem } from "./NotificationItem";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/notifications");

  const { notifications, unreadCount } = await getNotifications();

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
            {unreadCount > 0
              ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}`
              : "Vous êtes à jour."}
          </p>
        </div>
        {unreadCount > 0 && <MarkAllReadButton />}
      </div>

      {notifications.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-brand-200 bg-white p-8 text-center dark:border-brand-800/60 dark:bg-brand-900/30">
          <p className="font-medium">Aucune notification pour le moment</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
            {user.role === "CLIENT"
              ? "Vous serez prévenu ici quand un prestataire répondra à vos demandes ou vous écrira."
              : "Vous serez prévenu ici quand un client acceptera vos propositions ou vous écrira."}
          </p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {notifications.map((n) => (
            <li key={n.id}>
              <NotificationItem notification={n} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
