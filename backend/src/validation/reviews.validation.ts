import { z } from "zod";

// POST /api/bookings/:id/review
export const reviewCreateSchema = z.object({
  rating: z
    .number("La note doit être un nombre")
    .int("La note doit être un nombre entier")
    .min(1, "La note doit être entre 1 et 5")
    .max(5, "La note doit être entre 1 et 5"),
  // Commentaire facultatif : une chaîne vide devient null
  comment: z
    .string("Commentaire invalide")
    .trim()
    .max(1000, "Le commentaire ne doit pas dépasser 1000 caractères")
    .optional()
    .transform((value) => value || null),
});

// Id du prestataire dans l'URL (/api/providers/:id/reviews)
export const providerIdParamSchema = z.object({
  id: z.coerce.number("Id invalide").int("Id invalide").positive("Id invalide"),
});

export type ReviewCreateRequest = z.infer<typeof reviewCreateSchema>;
