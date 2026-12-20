import { z } from "zod";

// Id dans l'URL (/api/bookings/:id)
export const bookingIdParamSchema = z.object({
  id: z.coerce.number("Id invalide").int("Id invalide").positive("Id invalide"),
});

// GET /api/bookings/mine?status=EN_COURS
export const bookingListQuerySchema = z.object({
  status: z
    .enum(["CONFIRMEE", "EN_COURS", "TERMINEE", "ANNULEE"], "Statut invalide")
    .optional(),
});

export type BookingListQuery = z.infer<typeof bookingListQuerySchema>;
