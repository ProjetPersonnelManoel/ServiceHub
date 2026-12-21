import type { bookings } from "../db/schema";
import type { RequestStatus } from "./requests.types";

// Déduit de la table Drizzle : suit automatiquement le schéma
export type Booking = typeof bookings.$inferSelect;
export type BookingStatus = Booking["status"];

type Person = { id: number; firstName: string; lastName: string; city: string };

// Réservation + ce qu'il faut pour l'afficher sans autre appel :
// la demande, le prix convenu, le client et le prestataire
export type BookingDetail = Booking & {
  request: {
    id: number;
    title: string;
    status: RequestStatus;
    location: string | null;
    desiredDate: string | null;
  };
  proposal: { id: number; price: number; estimatedDays: number | null };
  client: Person;
  provider: Person;
  // Évaluation laissée par le client (null tant qu'il n'a pas noté le service)
  review: { id: number; rating: number; comment: string | null; createdAt: Date } | null;
};

// Déduit du schéma Zod (source unique de vérité pour les entrées HTTP)
export type { BookingListQuery } from "../validation/bookings.validation";
