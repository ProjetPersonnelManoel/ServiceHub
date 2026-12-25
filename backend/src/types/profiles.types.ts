import type { RatingSummary } from "./reviews.types";

// Catégorie maîtrisée, avec le nom de sa catégorie parente pour l'affichage ("Maison › Plomberie")
export type ProviderCategory = { id: number; name: string; parentId: number | null; parentName: string | null };

// Fiche publique d'un prestataire (GET /api/providers/:id)
export type ProviderPublicProfile = {
  provider: { id: number; firstName: string; lastName: string; city: string; memberSince: Date };
  profile: {
    bio: string | null;
    experienceYears: number | null;
    availability: string | null;
    hourlyRate: number | null;
    categories: ProviderCategory[];
  };
  rating: RatingSummary;
};

// Déduit du schéma Zod (source unique de vérité pour les entrées HTTP)
export type { ProviderProfileRequest } from "../validation/profiles.validation";
