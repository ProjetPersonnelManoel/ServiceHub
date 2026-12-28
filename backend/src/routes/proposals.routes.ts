import { Router } from "express";
import { ProposalsController } from "../controllers/proposals.controller";
import { MessagesController } from "../controllers/messages.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { proposalIdParamSchema } from "../validation/proposals.validation";
import { messageCreateSchema } from "../validation/messages.validation";

// Actions sur une proposition existante : /api/proposals/...
// (créer et lister les propositions d'une demande : voir requests.routes.ts, /api/requests/:id/proposals)
export const proposalsRouter = (): Router => {
  const router = Router();
  const controller = new ProposalsController();
  const messages = new MessagesController();
  const validId = validate(proposalIdParamSchema, "params");

  router.use(authenticate);

  // "/mine" AVANT "/:id/..." par lisibilité (pas d'ambiguïté ici : les routes /:id ont un suffixe)
  router.get("/mine", authorize("PRESTATAIRE"), controller.listMine);

  // Le prestataire retire la sienne
  router.post("/:id/withdraw", authorize("PRESTATAIRE"), validId, controller.withdraw);

  // L'auteur de la demande accepte ou refuse (le service vérifie qu'il s'agit bien de lui)
  router.post("/:id/accept", authorize("CLIENT"), validId, controller.accept);
  router.post("/:id/reject", authorize("CLIENT"), validId, controller.reject);

  // Messagerie entre l'auteur de la demande et le prestataire de la proposition
  // (le service vérifie qu'il s'agit bien de l'un des deux : 404 sinon)
  const participants = authorize("CLIENT", "PRESTATAIRE");
  router.get("/:id/messages", participants, validId, messages.thread);
  router.post("/:id/messages", participants, validId, validate(messageCreateSchema), messages.send);

  return router;
};
