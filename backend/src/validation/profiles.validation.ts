import { z } from "zod";

// Champ texte facultatif : vide ou absent → null
const optionalText = (max: number, message: string) =>
  z
    .string("Texte invalide")
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => value || null);

// PUT /api/providers/me/profile : la fiche complète est remplacée (un champ absent est effacé)
export const providerProfileSchema = z.object({
  bio: optionalText(2000, "La présentation ne doit pas dépasser 2000 caractères"),
  experienceYears: z
    .number("Nombre d'années invalide")
    .int("Nombre d'années invalide")
    .min(0, "Nombre d'années invalide")
    .max(60, "60 ans maximum")
    .nullish()
    .transform((value) => value ?? null),
  availability: optionalText(255, "255 caractères maximum"),
  hourlyRate: z
    .number("Tarif invalide")
    .positive("Le tarif doit être positif")
    .max(9999.99, "Tarif trop élevé")
    .multipleOf(0.01, "2 décimales maximum")
    .nullish()
    .transform((value) => value ?? null),
  // Sous-catégories maîtrisées (ex. Plomberie, Électricité)
  categoryIds: z
    .array(z.number("Catégorie invalide").int("Catégorie invalide").positive("Catégorie invalide"))
    .max(20, "20 catégories maximum")
    .refine((ids) => new Set(ids).size === ids.length, "Catégorie en double")
    .default([]),
});

export type ProviderProfileRequest = z.infer<typeof providerProfileSchema>;
