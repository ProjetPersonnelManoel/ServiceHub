import { formatDateTime, formatDays, formatPrice } from "@/lib/requestFormat";
import type { Proposal, ProposalWithProvider, ServiceRequest, User } from "@/lib/types";
import Link from "next/link";
import { MessageThread } from "@/components/MessageThread";
import { ProposalStatusBadge } from "@/components/ProposalStatusBadge";
import { RatingSummaryBadge } from "@/components/RatingSummaryBadge";
import { AcceptBudgetButton } from "./AcceptBudgetButton";
import { ProposalActionButton } from "./ProposalActionButton";
import { ProposalForm } from "./ProposalForm";

interface ProposalsSectionProps {
  request: ServiceRequest;
  user: User;
  // Déjà filtrées par le backend : toutes (auteur, admin) ou seulement la sienne (prestataire)
  proposals: ProposalWithProvider[];
  // Conversations existantes de cette demande : id de proposition → messages non lus
  conversations: Record<number, number>;
  // Discussion à ouvrir d'office (lien depuis la page "Messages")
  openDiscussion?: number;
}

const SECTION =
  "mt-6 rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30";

// Bloc "Propositions" du détail d'une demande, selon le rôle :
//   - auteur de la demande : les propositions reçues, avec Accepter / Refuser
//   - admin : les propositions, en lecture seule
//   - prestataire : sa proposition (avec Retirer) ou le formulaire pour en faire une
export function ProposalsSection({ request, user, proposals, conversations, openDiscussion }: ProposalsSectionProps) {
  if (user.role === "PRESTATAIRE") {
    return (
      <ProviderView
        request={request}
        mine={proposals[0]}
        userId={user.id}
        conversations={conversations}
        openDiscussion={openDiscussion}
      />
    );
  }

  const isOwner = request.clientId === user.id;
  if (!isOwner && user.role !== "ADMIN") return null;

  const canDecide = isOwner && request.status === "OUVERTE";

  return (
    <section className={SECTION}>
      <h2 className="font-medium">
        Propositions reçues{proposals.length > 0 && ` (${proposals.length})`}
      </h2>

      {proposals.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-600 dark:text-brand-100/70">
          {request.status === "OUVERTE"
            ? "Aucune proposition pour le moment. Les prestataires de la catégorie voient votre demande."
            : "Aucune proposition n'a été faite pour cette demande."}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {proposals.map((proposal) => (
            <li
              key={proposal.id}
              className={`rounded-xl border p-4 ${
                proposal.status === "ACCEPTEE"
                  ? "border-green-300 bg-green-50/50 dark:border-green-900 dark:bg-green-950/30"
                  : "border-brand-100 dark:border-brand-800/60"
              }`}
            >
              <ProposalSummary proposal={proposal} showProvider />
              {canDecide && proposal.status === "EN_ATTENTE" && (
                <div className="mt-4 flex flex-wrap items-start gap-2">
                  <ProposalActionButton proposalId={proposal.id} action="accept" />
                  <ProposalActionButton proposalId={proposal.id} action="reject" />
                </div>
              )}
              {/* L'admin voit les propositions mais pas les échanges privés */}
              {isOwner && showDiscussion(request, proposal, conversations) && (
                <MessageThread
                  proposalId={proposal.id}
                  currentUserId={user.id}
                  otherName={`${proposal.provider.firstName} ${proposal.provider.lastName.charAt(0)}.`}
                  unread={conversations[proposal.id] ?? 0}
                  defaultOpen={openDiscussion === proposal.id}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Discussion affichée si l'on peut encore écrire, ou s'il y a déjà des messages à relire
// (une proposition refusée sans aucun échange n'en affiche pas)
function showDiscussion(request: ServiceRequest, proposal: Proposal, conversations: Record<number, number>) {
  if (proposal.id in conversations) return true;
  if (request.status === "ANNULEE") return false;
  return proposal.status === "ACCEPTEE" || (proposal.status === "EN_ATTENTE" && request.status === "OUVERTE");
}

function ProviderView({
  request,
  mine,
  userId,
  conversations,
  openDiscussion,
}: {
  request: ServiceRequest;
  mine?: ProposalWithProvider;
  userId: number;
  conversations: Record<number, number>;
  openDiscussion?: number;
}) {
  // Proposition active (en attente, acceptée ou refusée) : on l'affiche
  if (mine && mine.status !== "RETIREE") {
    return (
      <section className={SECTION}>
        <h2 className="font-medium">Votre proposition</h2>
        <div className="mt-4">
          <ProposalSummary proposal={mine} />
        </div>
        {mine.status === "ACCEPTEE" && (
          <p className="mt-3 text-sm font-medium text-green-700 dark:text-green-400">
            Le client a retenu votre proposition.
          </p>
        )}
        {mine.status === "EN_ATTENTE" && request.status === "OUVERTE" && (
          <div className="mt-4">
            <ProposalActionButton proposalId={mine.id} action="withdraw" />
          </div>
        )}
        {showDiscussion(request, mine, conversations) && (
          <MessageThread
            proposalId={mine.id}
            currentUserId={userId}
            otherName="le client"
            unread={conversations[mine.id] ?? 0}
            defaultOpen={openDiscussion === mine.id}
          />
        )}
      </section>
    );
  }

  // Pas de proposition (ou retirée) : formulaire, tant que la demande est ouverte
  if (request.status !== "OUVERTE") return null;
  return (
    <section className={SECTION}>
      <h2 className="font-medium">Faire une proposition</h2>
      <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-brand-100/70">
        {mine
          ? "Vous aviez retiré votre proposition. Vous pouvez en envoyer une nouvelle."
          : "Indiquez votre prix et votre délai : le client comparera les propositions reçues."}
      </p>

      {/* Raccourci : le budget du client convient, pas besoin de remplir le formulaire.
          Sans budget, il n'y a pas d'offre à accepter : seul le formulaire reste */}
      {request.budget !== null && (
        <>
          <div className="mb-5 border-b border-brand-100 pb-6 dark:border-brand-800/60">
            <p className="mb-3 text-sm">Le budget du client vous convient ?</p>
            <AcceptBudgetButton requestId={request.id} budget={request.budget} />
          </div>
          <p className="mb-4 text-sm text-zinc-600 dark:text-brand-100/70">Sinon, proposez votre propre prix :</p>
        </>
      )}

      <ProposalForm requestId={request.id} previous={mine} />
    </section>
  );
}

function ProposalSummary({
  proposal,
  showProvider = false,
}: {
  proposal: ProposalWithProvider;
  showProvider?: boolean;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-2xl font-bold text-accent-700 dark:text-accent-300">
            {formatPrice(proposal.price)}
          </p>
          <p className="flex flex-wrap gap-x-3 text-sm text-zinc-600 dark:text-brand-100/70">
            {showProvider && (
              <>
                <Link
                  href={`/dashboard/providers/${proposal.provider.id}`}
                  className="font-medium text-zinc-900 underline-offset-2 hover:underline dark:text-brand-50"
                >
                  {proposal.provider.firstName} {proposal.provider.lastName.charAt(0)}.
                </Link>
                <span>{proposal.provider.city}</span>
                <RatingSummaryBadge rating={proposal.provider.rating} />
              </>
            )}
            <span>{formatDays(proposal.estimatedDays)}</span>
          </p>
        </div>
        <ProposalStatusBadge status={proposal.status} />
      </div>
      {proposal.message && (
        <p className="mt-3 text-sm whitespace-pre-line">{proposal.message}</p>
      )}
      <p className="mt-2 text-xs text-zinc-500">Envoyée le {formatDateTime(proposal.createdAt)}</p>
    </div>
  );
}
