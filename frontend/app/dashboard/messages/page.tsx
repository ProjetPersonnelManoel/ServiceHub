import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getInbox } from "@/lib/messages";
import { formatDateTime } from "@/lib/requestFormat";

export const metadata: Metadata = { title: "Messages" };

// Boîte de réception : une ligne par conversation, la plus récemment active en premier.
// Chaque ligne ouvre la demande, avec la discussion dépliée
export default async function MessagesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/messages");

  if (user.role === "ADMIN") {
    return (
      <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <h1 className="text-lg font-semibold">Messagerie réservée aux clients et aux prestataires</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
          Les échanges entre un client et un prestataire sont privés.
        </p>
      </div>
    );
  }

  const { conversations } = await getInbox();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
        {user.role === "CLIENT"
          ? "Vos échanges avec les prestataires qui ont répondu à vos demandes."
          : "Vos échanges avec les clients, au sujet de vos propositions."}
      </p>

      {conversations.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-brand-200 bg-white p-8 text-center dark:border-brand-800/60 dark:bg-brand-900/30">
          <p className="font-medium">Aucune conversation pour le moment</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
            {user.role === "CLIENT"
              ? "Ouvrez une de vos demandes : sous chaque proposition reçue, vous pouvez écrire au prestataire."
              : "Ouvrez une demande où vous avez fait une proposition : vous pouvez y écrire au client."}
          </p>
          <Link
            href="/dashboard/requests"
            className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            {user.role === "CLIENT" ? "Voir mes demandes" : "Voir les demandes"}
          </Link>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {conversations.map((c) => {
            const mine = c.lastMessage.senderId === user.id;
            return (
              <li key={c.id}>
                <Link
                  href={`/dashboard/requests/${c.request.id}?discussion=${c.proposalId}#discussion-${c.proposalId}`}
                  className={`flex items-start gap-4 rounded-2xl border bg-white p-4 transition hover:border-brand-300 dark:bg-brand-900/30 ${
                    c.unread > 0
                      ? "border-brand-300 dark:border-brand-600"
                      : "border-brand-100 dark:border-brand-800/60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className={c.unread > 0 ? "font-semibold" : "font-medium"}>
                        {c.other.firstName} {c.other.lastName}
                      </p>
                      <p className="text-xs text-zinc-500">{formatDateTime(c.lastMessage.createdAt)}</p>
                    </div>
                    <p className="text-sm text-zinc-500 dark:text-brand-100/60">{c.request.title}</p>
                    <p
                      className={`mt-1 line-clamp-1 text-sm ${
                        c.unread > 0 ? "text-zinc-900 dark:text-brand-50" : "text-zinc-600 dark:text-brand-100/70"
                      }`}
                    >
                      {mine && <span className="text-zinc-500">Vous : </span>}
                      {c.lastMessage.content}
                    </p>
                  </div>
                  {c.unread > 0 && (
                    <span
                      className="mt-0.5 rounded-full bg-accent-400 px-2 py-0.5 text-xs font-semibold text-zinc-900"
                      aria-label={`${c.unread} non lu${c.unread > 1 ? "s" : ""}`}
                    >
                      {c.unread}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
