import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import { getRequest, getRequestHistory } from "@/lib/requests";
import { getRequestProposals } from "@/lib/proposals";
import { getRequestBooking } from "@/lib/bookings";
import { getInbox } from "@/lib/messages";
import {
  categoryLabels,
  formatBudget,
  formatDateTime,
  formatDay,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "@/lib/requestFormat";
import type { RequestEvent } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { CancelRequestButton } from "./CancelRequestButton";
import { ProposalsSection } from "./ProposalsSection";
import { BookingSection } from "./BookingSection";

export const metadata: Metadata = { title: "Demande" };

export default async function RequestDetailPage({ params, searchParams }: PageProps<"/dashboard/requests/[id]">) {
  const { id } = await params;
  // ?discussion=12 : arrivée depuis la page "Messages", on ouvre ce fil
  const { discussion } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=/dashboard/requests/${id}`);

  // 404 du backend (inexistante ou non visible) → not-found.tsx
  const request = await getRequest(Number(id));
  if (!request) notFound();

  // history : null si l'utilisateur n'y a pas accès (prestataire)
  // booking : null tant qu'aucune proposition n'est acceptée, ou pour les prestataires non retenus
  const [history, categories, proposals, booking, inbox] = await Promise.all([
    getRequestHistory(request.id),
    getCategoryTree(),
    getRequestProposals(request.id),
    request.status === "OUVERTE" ? null : getRequestBooking(request.id),
    getInbox(),
  ]);
  // Conversations de cette demande : id de proposition → non lus
  const conversations = Object.fromEntries(
    inbox.conversations.filter((c) => c.request.id === request.id).map((c) => [c.proposalId, c.unread]),
  );
  const category = categoryLabels(categories).get(request.categoryId) ?? "Catégorie inconnue";

  const isOwner = request.clientId === user.id;
  const canEdit = isOwner && request.status === "OUVERTE";
  // Une fois un prestataire choisi, on annule par la réservation (bloc "Réservation")
  const canCancel = isOwner && request.status === "OUVERTE";

  return (
    <>
      <Link
        href="/dashboard/requests"
        className="text-sm text-zinc-600 hover:text-brand-700 dark:text-brand-100/70 dark:hover:text-brand-300"
      >
        ← {isOwner ? "Mes demandes" : "Demandes"}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{request.title}</h1>
        <StatusBadge status={request.status} />
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500 dark:text-brand-100/60">
        <span>{category}</span>
        <span>Publiée le {formatDateTime(request.createdAt)}</span>
      </p>

      <section className="mt-6 rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <p className="text-sm leading-relaxed whitespace-pre-line">{request.description}</p>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-brand-100 pt-5 sm:grid-cols-2 dark:border-brand-800/60">
          <Info label="Lieu" value={request.location ?? "Non précisé"} />
          <Info label="Budget" value={formatBudget(request.budget)} highlight={request.budget !== null} />
          <Info label="Priorité" value={PRIORITY_LABELS[request.priority]} />
          <Info label="Date souhaitée" value={formatDay(request.desiredDate)} />
        </dl>

        {(canEdit || canCancel) && (
          <div className="mt-6 flex flex-wrap items-start gap-3 border-t border-brand-100 pt-5 dark:border-brand-800/60">
            {canEdit && (
              <Link
                href={`/dashboard/requests/${request.id}/edit`}
                className="h-10 rounded-lg border border-brand-200 px-4 text-sm font-medium leading-10 transition hover:bg-brand-50 dark:border-brand-700/60 dark:hover:bg-brand-900/40"
              >
                Modifier
              </Link>
            )}
            {canCancel && <CancelRequestButton requestId={request.id} />}
          </div>
        )}
      </section>

      {booking && <BookingSection booking={booking} user={user} />}

      <ProposalsSection
        request={request}
        user={user}
        proposals={proposals}
        conversations={conversations}
        openDiscussion={typeof discussion === "string" ? Number(discussion) : undefined}
      />

      {history && <History events={history} />}
    </>
  );
}

// highlight : valeur en couleur d'accent (budget)
function Info({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 font-medium ${highlight ? "text-accent-700 dark:text-accent-300" : ""}`}>{value}</dd>
    </div>
  );
}

// Suivi horodaté des changements de statut (§8 du cahier des charges)
function History({ events }: { events: RequestEvent[] }) {
  return (
    <section className="mt-6 rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
      <h2 className="font-medium">Historique</h2>
      <ol className="mt-4 flex flex-col gap-3 border-l border-brand-100 pl-4 dark:border-brand-800/60">
        {events.map((event) => (
          <li key={event.id} className="text-sm">
            <span className="font-medium">
              {event.oldStatus === null
                ? "Demande publiée"
                : `${STATUS_LABELS[event.oldStatus]} → ${STATUS_LABELS[event.newStatus]}`}
            </span>
            <span className="block text-xs text-zinc-500">{formatDateTime(event.createdAt)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
