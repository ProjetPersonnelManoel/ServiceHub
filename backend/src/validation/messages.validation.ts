import { z } from "zod";

// ----- Envoi : POST /api/proposals/:id/messages -----

export const messageCreateSchema = z.object({
  content: z
    .string("Message requis")
    .trim()
    .min(1, "Le message est vide")
    .max(2000, "2000 caractères maximum"),
});

export type MessageCreateRequest = z.infer<typeof messageCreateSchema>;
