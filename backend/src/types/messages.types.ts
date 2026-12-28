import type { conversations, messages } from "../db/schema";
import type { ProposalStatus } from "./proposals.types";
import type { RequestStatus } from "./requests.types";

// Déduits des tables Drizzle. Une conversation = un client + un prestataire, pour une demande
// (donc une par proposition : un prestataire fait au plus une proposition par demande)
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;

// Fil d'une proposition : les messages et si l'utilisateur peut encore écrire
export type MessageThread = { messages: Message[]; canWrite: boolean };

// Une ligne de la boîte de réception (page "Messages")
export type ConversationSummary = {
  id: number;
  proposalId: number;
  request: { id: number; title: string; status: RequestStatus };
  proposalStatus: ProposalStatus;
  // L'autre participant (nom abrégé, comme ailleurs dans l'application)
  other: { firstName: string; lastName: string };
  lastMessage: { content: string; senderId: number; createdAt: Date };
  unread: number;
};

export type { MessageCreateRequest } from "../validation/messages.validation";
