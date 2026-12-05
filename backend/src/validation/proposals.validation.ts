import { z } from "zod";

// ----- Création : POST /api/requests/:id/proposals -----

export const proposalCreateSchema = z.object({
  // decimal(10, 2) en base : 2 décimales maximum
  price: z
    .number("Prix requis")
    .positive("Le prix doit être positif")
    .max(99_999_999, "Prix trop élevé")
    .multipleOf(0.01, "2 décimales maximum"),
  message: z.string().trim().max(2000, "2000 caractères maximum").optional(),
  estimatedDays: z
    .number("Délai invalide")
    .int("Nombre de jours entier")
    .min(1, "1 jour minimum")
    .max(365, "365 jours maximum")
    .optional(),
});

// Id dans l'URL (/api/proposals/:id)
export const proposalIdParamSchema = z.object({
  id: z.coerce.number("Id invalide").int("Id invalide").positive("Id invalide"),
});

export type ProposalCreateRequest = z.infer<typeof proposalCreateSchema>;
