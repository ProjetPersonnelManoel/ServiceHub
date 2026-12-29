import type { Request, Response } from "express";
import { NotificationService } from "../services/notifications.services";

const service = new NotificationService();

export class NotificationsController {
  // GET /api/notifications : les 50 dernières + nombre de non lues
  list = async (req: Request, res: Response) => {
    res.json(await service.list(req.user!));
  };

  // POST /api/notifications/:id/read
  markRead = async (req: Request, res: Response) => {
    await service.markRead(req.user!, Number(req.params.id));
    res.status(204).end();
  };

  // POST /api/notifications/read-all
  markAllRead = async (req: Request, res: Response) => {
    await service.markAllRead(req.user!);
    res.status(204).end();
  };
}
