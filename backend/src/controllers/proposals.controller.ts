import type { Request, Response } from "express";
import { ProposalService } from "../services/proposals.services";

const service = new ProposalService();

// req.user est garanti par authenticate (toutes les routes de propositions sont protégées)
// Les ids de l'URL sont déjà validés par validate(..., "params") : Number() est sûr
// Express 5 transmet automatiquement les erreurs async (AppError) à errorHandler
export class ProposalsController {
  // /api/requests/:id/proposals : ici :id est l'id de la DEMANDE
  listForRequest = async (req: Request, res: Response) => {
    const proposals = await service.listForRequest(req.user!, Number(req.params.id));
    res.json({ proposals });
  };

  create = async (req: Request, res: Response) => {
    const proposal = await service.createProposal(req.user!, Number(req.params.id), req.body);
    res.status(201).json({ proposal });
  };

  // /api/proposals/... : ici :id est l'id de la PROPOSITION
  listMine = async (req: Request, res: Response) => {
    const proposals = await service.listMine(req.user!);
    res.json({ proposals });
  };

  withdraw = async (req: Request, res: Response) => {
    const proposal = await service.withdrawProposal(req.user!, Number(req.params.id));
    res.json({ proposal });
  };

  accept = async (req: Request, res: Response) => {
    const result = await service.acceptProposal(req.user!, Number(req.params.id));
    res.json(result); // { proposal, request }
  };

  reject = async (req: Request, res: Response) => {
    const proposal = await service.rejectProposal(req.user!, Number(req.params.id));
    res.json({ proposal });
  };
}
