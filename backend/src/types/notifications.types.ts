import type { notifications } from "../db/schema";

export type Notification = typeof notifications.$inferSelect;

// Ce qui a déclenché la notification (le frontend peut s'en servir pour l'icône)
export type NotificationType =
  | "PROPOSAL_RECEIVED" // client : un prestataire a répondu à sa demande
  | "PROPOSAL_ACCEPTED" // prestataire : sa proposition est retenue
  | "PROPOSAL_REJECTED" // prestataire : refusée, ou un autre prestataire a été choisi
  | "BOOKING_STARTED" // client : le prestataire a démarré le service
  | "BOOKING_COMPLETED" // prestataire : le client a confirmé la fin du service
  | "BOOKING_CANCELLED" // l'autre participant a annulé la réservation
  | "REVIEW_RECEIVED" // prestataire : nouvel avis
  | "REQUEST_CANCELLED" // prestataire : le client a annulé une demande où il avait proposé
  | "NEW_MESSAGE"; // nouveau(x) message(s) dans une conversation

export type NewNotification = {
  userId: number;
  type: NotificationType;
  title: string;
  content?: string;
  link: string;
};
