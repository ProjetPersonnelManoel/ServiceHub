import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import { getRequest, getRequestHistory } from "@/lib/requests";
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

export const metadata: Metadata = { title: "Demande" };

export default async function RequestDetailPage({ params }: PageProps<"/dashboard/requests/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=/dashboard/requests/${id}`);

  // 404 du backend (inexistante ou non visible) → not-found.tsx
  const request = await getRequest(Number(id));
  if (!request) notFound();

  // null si l'utilisateur n'a pas accès à l'historique (prestataire)
  const [history, categories] = await Promise.all([getRequestHistory(request.id), getCategoryTree()]);
  const category = categoryLabels(categories).get(request.categoryId) ?? "Catégorie inconnue";

  const isOwner = request.clientId === user.id;
  const canEdit = isOwner && request.status === "OUVERTE";
  const canCancel = isOwner && (request.status === "OUVERTE" || request.status === "ATTRIBUEE");

  return (
    <>
      <Link
        href="/dashboard/requests"
        className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        ← {isOwner ? "Mes demandes" : "Demandes"}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{request.title}</h1>
        <StatusBadge status={request.status} />
      </div>
      <p className="mt-1 text-sm text-zinc-500">
        {category} · Publiée le {formatDateTime(request.createdAt)}
      </p>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm leading-relaxed whitespace-pre-line">{request.description}</p>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-zinc-200 pt-5 sm:grid-cols-2 dark:border-zinc-800">
          <Info label="Lieu" value={request.location ?? "Non précisé"} />
          <Info label="Budget" value={formatBudget(request.budget)} />
          <Info label="Priorité" value={PRIORITY_LABELS[request.priority]} />
          <Info label="Date souhaitée" value={formatDay(request.desiredDate)} />
        </dl>

        {(canEdit || canCancel) && (
          <div className="mt-6 flex flex-wrap items-start gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            {canEdit && (
              <Link
                href={`/dashboard/requests/${request.id}/edit`}
                className="h-10 rounded-lg border border-zinc-300 px-4 text-sm font-medium leading-10 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Modifier
              </Link>
            )}
            {canCancel && <CancelRequestButton requestId={request.id} />}
          </div>
        )}
      </section>

      {history && <History events={history} />}
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

// Suivi horodaté des changements de statut (§8 du cahier des charges)
function History({ events }: { events: RequestEvent[] }) {
  return (
    <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="font-medium">Historique</h2>
      <ol className="mt-4 flex flex-col gap-3 border-l border-zinc-200 pl-4 dark:border-zinc-800">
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
