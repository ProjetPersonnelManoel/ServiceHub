import type { Request, Response } from "express";
import { MessageService } from "../services/messages.services";

const service = new MessageService();

// req.user est garanti par authenticate ; ids et body déjà validés par validate()
export class MessagesController {
  // GET /api/proposals/:id/messages : le fil de la proposition (marque les messages reçus comme lus)
  thread = async (req: Request, res: Response) => {
    res.json(await service.getThread(req.user!, Number(req.params.id)));
  };

  // POST /api/proposals/:id/messages
  send = async (req: Request, res: Response) => {
    const message = await service.send(req.user!, Number(req.params.id), req.body);
    res.status(201).json({ message });
  };

  // GET /api/conversations : boîte de réception
  list = async (req: Request, res: Response) => {
    res.json(await service.listConversations(req.user!));
  };
}
