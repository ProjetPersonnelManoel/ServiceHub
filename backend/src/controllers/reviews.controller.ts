import type { Request, Response } from "express";
import { ReviewService } from "../services/reviews.services";

const service = new ReviewService();

// req.user est garanti par authenticate ; ids et body déjà validés par validate()
export class ReviewsController {
  // POST /api/bookings/:id/review : ici :id est l'id de la RÉSERVATION
  create = async (req: Request, res: Response) => {
    const review = await service.create(req.user!, Number(req.params.id), req.body);
    res.status(201).json({ review });
  };

  // GET /api/providers/:id/reviews : ici :id est l'id du PRESTATAIRE
  listForProvider = async (req: Request, res: Response) => {
    res.json(await service.listForProvider(Number(req.params.id)));
  };
}
