import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getMyProposals } from "@/lib/proposals";
import { formatDateTime, formatDays, formatPrice, STATUS_LABELS } from "@/lib/requestFormat";
import { ProposalStatusBadge } from "@/components/ProposalStatusBadge";

export const metadata: Metadata = { title: "Mes propositions" };

// Suivi des propositions envoyées par le prestataire connecté
export default async function MyProposalsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/proposals");

  if (user.role !== "PRESTATAIRE") {
    return (
      <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <h1 className="text-lg font-semibold">Réservé aux prestataires</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
          Cette page liste les propositions envoyées par un prestataire.
        </p>
      </div>
    );
  }

  const proposals = await getMyProposals();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Mes propositions</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Les propositions que vous avez envoyées et leur réponse.
      </p>

      {proposals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-200 p-8 text-center dark:border-brand-700/60">
          <p className="font-medium">Vous n&apos;avez encore envoyé aucune proposition.</p>
          <Link href="/dashboard/requests" className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
            Voir les demandes ouvertes
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {proposals.map((proposal) => (
            <li key={proposal.id}>
              <Link
                href={`/dashboard/requests/${proposal.request.id}`}
                className="block rounded-2xl border border-brand-100 bg-white p-5 transition hover:border-brand-400 dark:border-brand-800/60 dark:bg-brand-900/30 dark:hover:border-brand-600"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-medium">{proposal.request.title}</h2>
                  <ProposalStatusBadge status={proposal.status} />
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-zinc-600 dark:text-brand-100/70">
                  <span className="font-semibold text-accent-700 dark:text-accent-300">
                    {formatPrice(proposal.price)}
                  </span>
                  <span>{formatDays(proposal.estimatedDays)}</span>
                </p>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span>Demande : {STATUS_LABELS[proposal.request.status].toLowerCase()}</span>
                  <span>Envoyée le {formatDateTime(proposal.createdAt)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
