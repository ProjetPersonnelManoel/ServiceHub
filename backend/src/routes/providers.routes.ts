import { Router } from "express";
import { ReviewsController } from "../controllers/reviews.controller";
import { ProfilesController } from "../controllers/profiles.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { providerIdParamSchema } from "../validation/reviews.validation";
import { providerProfileSchema } from "../validation/profiles.validation";

// Fiche publique des prestataires (profil, catégories, évaluations)
export const providersRouter = (): Router => {
  const router = Router();
  const reviews = new ReviewsController();
  const profiles = new ProfilesController();
  const validId = validate(providerIdParamSchema, "params");

  router.use(authenticate);

  // Le prestataire connecté remplit ou modifie sa fiche
  router.put("/me/profile", authorize("PRESTATAIRE"), validate(providerProfileSchema), profiles.saveMyProfile);

  // Visible par tout utilisateur connecté : la fiche, puis les évaluations reçues
  router.get("/:id", validId, profiles.getProvider);
  router.get("/:id/reviews", validId, reviews.listForProvider);

  return router;
};
