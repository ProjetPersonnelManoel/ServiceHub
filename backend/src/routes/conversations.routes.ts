import { Router } from "express";
import { MessagesController } from "../controllers/messages.controller";
import { authenticate, authorize } from "../middlewares/auth.middlewares";

// Boîte de réception : /api/conversations
// (lire et écrire dans un fil : voir proposals.routes.ts, /api/proposals/:id/messages)
export const conversationsRouter = (): Router => {
  const router = Router();
  const controller = new MessagesController();

  router.get("/", authenticate, authorize("CLIENT", "PRESTATAIRE"), controller.list);

  return router;
};
