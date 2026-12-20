import { Router } from "express";
import { RequestsController } from "../controllers/requests.controller";
import { ProposalsController } from "../controllers/proposals.controller";
import { BookingsController } from "../controllers/bookings.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import {
  requestCreateSchema,
  requestIdParamSchema,
  requestListQuerySchema,
  requestUpdateSchema,
} from "../validation/requests.validation";
import { proposalCreateSchema } from "../validation/proposals.validation";

export const requestsRouter = (): Router => {
  const router = Router();
  const controller = new RequestsController();
  const proposals = new ProposalsController();
  const bookings = new BookingsController();
  const clientOnly = authorize("CLIENT");
  const validId = validate(requestIdParamSchema, "params");
  const validQuery = validate(requestListQuerySchema, "query");

  // Toutes les routes exigent d'être connecté
  router.use(authenticate);

  // Listes. "/mine" AVANT "/:id", sinon Express prendrait "mine" pour un id
  router.get("/", authorize("PRESTATAIRE", "ADMIN"), validQuery, controller.listOpen);
  router.get("/mine", clientOnly, validQuery, controller.listMine);

  // Une demande : la visibilité (propriétaire, admin, prestataire si ouverte) est vérifiée par le service
  router.get("/:id", validId, controller.getById);
  router.get("/:id/history", validId, controller.history);

  // Écriture : réservée aux clients (le service vérifie en plus qu'il s'agit du propriétaire)
  router.post("/", clientOnly, validate(requestCreateSchema), controller.create);
  router.patch("/:id", clientOnly, validId, validate(requestUpdateSchema), controller.update);
  router.post("/:id/cancel", clientOnly, validId, controller.cancel);

  // Propositions d'une demande : un prestataire en fait une ; chacun voit celles qu'il a le droit de voir
  router.get("/:id/proposals", validId, proposals.listForRequest);
  router.post(
    "/:id/proposals",
    authorize("PRESTATAIRE"),
    validId,
    validate(proposalCreateSchema),
    proposals.create,
  );

  // Réservation d'une demande : visible par le client, le prestataire choisi et l'admin
  router.get("/:id/booking", validId, bookings.getForRequest);

  return router;
};
