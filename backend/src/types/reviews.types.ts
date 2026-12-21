import type { reviews } from "../db/schema";

// Déduit de la table Drizzle. Une évaluation = une réservation terminée, notée par son client
export type Review = typeof reviews.$inferSelect;

// Note moyenne d'un prestataire (average : null tant qu'il n'a aucune évaluation)
export type RatingSummary = { average: number | null; count: number };

// Évaluation affichée sur la fiche d'un prestataire : qui l'a laissée, pour quelle demande
export type ReviewWithContext = Review & {
  client: { firstName: string; lastName: string };
  request: { id: number; title: string };
};

// Déduit du schéma Zod (source unique de vérité pour les entrées HTTP)
export type { ReviewCreateRequest } from "../validation/reviews.validation";
