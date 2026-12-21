import { Router } from "express";
import { BookingsController } from "../controllers/bookings.controller";
import { ReviewsController } from "../controllers/reviews.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { bookingIdParamSchema, bookingListQuerySchema } from "../validation/bookings.validation";
import { reviewCreateSchema } from "../validation/reviews.validation";

// Une réservation naît quand le client accepte une proposition (voir proposals.routes.ts)
// Réservation d'une demande : voir requests.routes.ts, /api/requests/:id/booking
export const bookingsRouter = (): Router => {
  const router = Router();
  const controller = new BookingsController();
  const reviews = new ReviewsController();
  const validId = validate(bookingIdParamSchema, "params");

  router.use(authenticate);

  // Toutes les réservations : vue d'ensemble de l'admin
  router.get("/", authorize("ADMIN"), validate(bookingListQuerySchema, "query"), controller.listAll);

  // "/mine" AVANT "/:id", sinon Express prendrait "mine" pour un id
  router.get(
    "/mine",
    authorize("CLIENT", "PRESTATAIRE"),
    validate(bookingListQuerySchema, "query"),
    controller.listMine,
  );
  // Visibilité (client, prestataire, admin) vérifiée par le service
  router.get("/:id", validId, controller.getById);

  // Le service vérifie en plus qu'il s'agit bien du prestataire / du client de CETTE réservation
  router.post("/:id/start", authorize("PRESTATAIRE"), validId, controller.start);
  router.post("/:id/complete", authorize("CLIENT"), validId, controller.complete);
  router.post("/:id/cancel", authorize("CLIENT", "PRESTATAIRE"), validId, controller.cancel);

  // Évaluation du prestataire par le client, une fois le service terminé
  router.post("/:id/review", authorize("CLIENT"), validId, validate(reviewCreateSchema), reviews.create);

  return router;
};
