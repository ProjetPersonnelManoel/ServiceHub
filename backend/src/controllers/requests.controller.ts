import type { Request, Response } from "express";
import { RequestService } from "../services/requests.services";
import type { RequestListQuery } from "../types/requests.types";

const service = new RequestService();

// req.user est garanti par authenticate (toutes les routes de demandes sont protégées)
// L'id de l'URL est déjà validé par validate(requestIdParamSchema, "params") : Number() est sûr
// Les filtres de l'URL validés et convertis sont dans res.locals.query (req.query est en lecture seule en Express 5)
// Express 5 transmet automatiquement les erreurs async (AppError) à errorHandler
export class RequestsController {
  listOpen = async (req: Request, res: Response) => {
    const result = await service.listOpenRequests(res.locals.query as RequestListQuery);
    res.json(result);
  };

  listMine = async (req: Request, res: Response) => {
    const result = await service.listMyRequests(req.user!, res.locals.query as RequestListQuery);
    res.json(result);
  };

  getById = async (req: Request, res: Response) => {
    const request = await service.getRequest(req.user!, Number(req.params.id));
    res.json({ request });
  };

  create = async (req: Request, res: Response) => {
    const request = await service.createRequest(req.user!, req.body);
    res.status(201).json({ request });
  };

  update = async (req: Request, res: Response) => {
    const request = await service.updateRequest(req.user!, Number(req.params.id), req.body);
    res.json({ request });
  };

  cancel = async (req: Request, res: Response) => {
    const request = await service.cancelRequest(req.user!, Number(req.params.id));
    res.json({ request });
  };

  history = async (req: Request, res: Response) => {
    const events = await service.getHistory(req.user!, Number(req.params.id));
    res.json({ events });
  };
}
