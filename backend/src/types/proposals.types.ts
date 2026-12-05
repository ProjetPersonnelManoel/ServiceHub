import type { proposals } from "../db/schema";
import type { RequestStatus } from "./requests.types";

// Déduit de la table Drizzle : suit automatiquement le schéma
export type Proposal = typeof proposals.$inferSelect;
export type ProposalStatus = Proposal["status"];

// Proposition + infos publiques du prestataire (liste vue par le client)
export type ProposalWithProvider = Proposal & {
  provider: { id: number; firstName: string; lastName: string; city: string };
};

// Proposition + infos de la demande ("mes propositions" du prestataire)
export type ProposalWithRequest = Proposal & {
  request: { id: number; title: string; status: RequestStatus };
};

// Déduit du schéma Zod (source unique de vérité pour les entrées HTTP)
export type { ProposalCreateRequest } from "../validation/proposals.validation";
