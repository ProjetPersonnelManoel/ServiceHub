import type { Request, Response } from "express";
import { BookingService } from "../services/bookings.services";
import type { BookingListQuery } from "../types/bookings.types";

const service = new BookingService();

// req.user est garanti par authenticate (toutes les routes de réservations sont protégées)
// Les ids de l'URL sont déjà validés par validate(..., "params") : Number() est sûr
// Express 5 transmet automatiquement les erreurs async (AppError) à errorHandler
export class BookingsController {
  // /api/requests/:id/booking : ici :id est l'id de la DEMANDE
  getForRequest = async (req: Request, res: Response) => {
    const booking = await service.getForRequest(req.user!, Number(req.params.id));
    res.json({ booking });
  };

  // /api/bookings/... : ici :id est l'id de la RÉSERVATION
  listMine = async (req: Request, res: Response) => {
    // Filtres validés par validate(..., "query") : req.query est en lecture seule en Express 5
    const bookings = await service.listMine(req.user!, res.locals.query as BookingListQuery);
    res.json({ bookings });
  };

  listAll = async (_req: Request, res: Response) => {
    const bookings = await service.listAll(res.locals.query as BookingListQuery);
    res.json({ bookings });
  };

  getById = async (req: Request, res: Response) => {
    const booking = await service.getBooking(req.user!, Number(req.params.id));
    res.json({ booking });
  };

  start = async (req: Request, res: Response) => {
    const booking = await service.start(req.user!, Number(req.params.id));
    res.json({ booking });
  };

  complete = async (req: Request, res: Response) => {
    const booking = await service.complete(req.user!, Number(req.params.id));
    res.json({ booking });
  };

  cancel = async (req: Request, res: Response) => {
    const booking = await service.cancel(req.user!, Number(req.params.id));
    res.json({ booking });
  };
}
