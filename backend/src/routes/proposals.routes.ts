import { Router } from "express";
import { ProposalsController } from "../controllers/proposals.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { proposalIdParamSchema } from "../validation/proposals.validation";

// Actions sur une proposition existante : /api/proposals/...
// (créer et lister les propositions d'une demande : voir requests.routes.ts, /api/requests/:id/proposals)
export const proposalsRouter = (): Router => {
  const router = Router();
  const controller = new ProposalsController();
  const validId = validate(proposalIdParamSchema, "params");

  router.use(authenticate);

  // "/mine" AVANT "/:id/..." par lisibilité (pas d'ambiguïté ici : les routes /:id ont un suffixe)
  router.get("/mine", authorize("PRESTATAIRE"), controller.listMine);

  // Le prestataire retire la sienne
  router.post("/:id/withdraw", authorize("PRESTATAIRE"), validId, controller.withdraw);

  // L'auteur de la demande accepte ou refuse (le service vérifie qu'il s'agit bien de lui)
  router.post("/:id/accept", authorize("CLIENT"), validId, controller.accept);
  router.post("/:id/reject", authorize("CLIENT"), validId, controller.reject);

  return router;
};
