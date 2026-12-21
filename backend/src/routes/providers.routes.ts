import { Router } from "express";
import { ReviewsController } from "../controllers/reviews.controller";
import { authenticate } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { providerIdParamSchema } from "../validation/reviews.validation";

// Informations publiques sur les prestataires (le profil complet viendra ici aussi)
export const providersRouter = (): Router => {
  const router = Router();
  const reviews = new ReviewsController();

  router.use(authenticate);

  // Note moyenne et évaluations reçues : visible par tout utilisateur connecté
  router.get("/:id/reviews", validate(providerIdParamSchema, "params"), reviews.listForProvider);

  return router;
};
