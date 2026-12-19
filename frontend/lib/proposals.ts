import { backendFetch } from "./session";
import type { ProposalWithProvider, ProposalWithRequest } from "./types";

// Lecture des propositions depuis les Server Components (cookie transmis par backendFetch).
// Les actions (proposer, accepter, refuser, retirer) se font depuis le navigateur avec apiFetch.

// Propositions d'une demande : toutes pour l'auteur et l'admin, la sienne pour un prestataire
export async function getRequestProposals(requestId: number): Promise<ProposalWithProvider[]> {
  const res = await backendFetch(`/requests/${requestId}/proposals`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error("Impossible de charger les propositions");
  const { proposals } = (await res.json()) as { proposals: ProposalWithProvider[] };
  return proposals;
}

// Propositions du prestataire connecté
export async function getMyProposals(): Promise<ProposalWithRequest[]> {
  const res = await backendFetch("/proposals/mine");
  if (!res.ok) throw new Error("Impossible de charger vos propositions");
  const { proposals } = (await res.json()) as { proposals: ProposalWithRequest[] };
  return proposals;
}
