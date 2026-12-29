import { Router } from "express";
import { NotificationsController } from "../controllers/notifications.controller";
import { authenticate } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import { notificationIdParamSchema } from "../validation/notifications.validation";

// /api/notifications : chacun ne voit et ne modifie que les siennes
export const notificationsRouter = (): Router => {
  const router = Router();
  const controller = new NotificationsController();

  router.use(authenticate);
  router.get("/", controller.list);
  router.post("/read-all", controller.markAllRead);
  router.post("/:id/read", validate(notificationIdParamSchema, "params"), controller.markRead);

  return router;
};
