import { z } from "zod";

export const notificationIdParamSchema = z.object({
  id: z.coerce.number("Id invalide").int("Id invalide").positive("Id invalide"),
});
