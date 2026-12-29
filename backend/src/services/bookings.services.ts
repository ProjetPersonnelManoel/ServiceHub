import { BookingRepository, type BookingStep } from "../repositories/bookings.repositories";
import { RequestRepository } from "../repositories/requests.repositories";
import { AppError } from "../utils/AppError";
import { NotificationService, links, shortName } from "./notifications.services";
import type { JwtPayload } from "../types/auth.types";
import type { BookingDetail, BookingListQuery } from "../types/bookings.types";

const repo = new BookingRepository();
const requestRepo = new RequestRepository();
const notifications = new NotificationService();

const NOT_FOUND_MESSAGE = "Réservation introuvable";
const CONFLICT_MESSAGE = "La réservation a été modifiée entre-temps, rechargez la page";

// Cycle de vie : la réservation et la demande avancent ensemble
//   CONFIRMEE → EN_COURS → TERMINEE      (demande : ATTRIBUEE → EN_COURS → TERMINEE)
//   CONFIRMEE → ANNULEE                  (demande : ATTRIBUEE → ANNULEE)
const START: BookingStep = { from: "CONFIRMEE", to: "EN_COURS", requestFrom: "ATTRIBUEE", requestTo: "EN_COURS" };
const COMPLETE: BookingStep = { from: "EN_COURS", to: "TERMINEE", requestFrom: "EN_COURS", requestTo: "TERMINEE" };

// Règles : le prestataire choisi démarre le service ; le client confirme qu'il est terminé ;
// l'un ou l'autre peut annuler tant que le service n'a pas commencé.
// Seuls le client, le prestataire et l'admin voient une réservation (404 pour les autres)
export class BookingService {
  async getBooking(user: JwtPayload, id: number): Promise<BookingDetail> {
    const booking = await repo.findDetailById(id);
    if (!booking || !this.canSee(user, booking)) throw new AppError(404, NOT_FOUND_MESSAGE);
    return booking;
  }

  // Réservation d'une demande (page de la demande). 404 aussi aux prestataires non retenus
  async getForRequest(user: JwtPayload, requestId: number): Promise<BookingDetail> {
    const booking = await repo.findDetailByRequest(requestId);
    if (!booking || !this.canSee(user, booking)) {
      throw new AppError(404, "Aucune réservation pour cette demande");
    }
    return booking;
  }

  async listMine(user: JwtPayload, { status }: BookingListQuery): Promise<BookingDetail[]> {
    return repo.findForUser(user.id, status);
  }

  // Vue d'ensemble pour l'admin (la route est réservée au rôle ADMIN)
  async listAll({ status }: BookingListQuery): Promise<BookingDetail[]> {
    return repo.findAll(status);
  }

  async start(user: JwtPayload, id: number): Promise<BookingDetail> {
    const booking = await this.getBooking(user, id);
    if (booking.provider.id !== user.id) {
      throw new AppError(403, "Seul le prestataire choisi peut démarrer le service");
    }
    if (booking.status !== "CONFIRMEE") {
      throw new AppError(409, "Seule une réservation confirmée peut démarrer");
    }
    const started = await this.advance(booking, { ...START, set: { startedAt: new Date() } }, user.id);
    await notifications.notify(async () => ({
      userId: booking.client.id,
      type: "BOOKING_STARTED",
      title: "Service démarré",
      content: `${await shortName(booking.provider.id)} a commencé « ${booking.request.title} »`,
      link: links.request(booking.request.id),
    }));
    return started;
  }

  async complete(user: JwtPayload, id: number): Promise<BookingDetail> {
    const booking = await this.getBooking(user, id);
    if (booking.client.id !== user.id) {
      throw new AppError(403, "Seul le client peut confirmer que le service est terminé");
    }
    if (booking.status !== "EN_COURS") {
      throw new AppError(409, "Seul un service en cours peut être terminé");
    }
    const completed = await this.advance(booking, { ...COMPLETE, set: { completedAt: new Date() } }, user.id);
    await notifications.notify(async () => ({
      userId: booking.provider.id,
      type: "BOOKING_COMPLETED",
      title: "Service terminé",
      content: `${await shortName(booking.client.id)} a confirmé la fin de « ${booking.request.title} »`,
      link: links.request(booking.request.id),
    }));
    return completed;
  }

  // Annule la réservation ET la demande (même transaction que l'annulation d'une demande)
  async cancel(user: JwtPayload, id: number): Promise<BookingDetail> {
    const booking = await this.getBooking(user, id);
    if (booking.client.id !== user.id && booking.provider.id !== user.id) {
      throw new AppError(403, "Seuls le client et le prestataire peuvent annuler la réservation");
    }
    if (booking.status !== "CONFIRMEE") {
      throw new AppError(409, "Le service a commencé : la réservation ne peut plus être annulée");
    }
    if (!(await requestRepo.cancelRequest(booking.request.id, "ATTRIBUEE", user.id))) {
      throw new AppError(409, CONFLICT_MESSAGE);
    }
    // Prévient l'autre participant (l'admin ne peut pas annuler : seuls ces deux-là arrivent ici)
    const other = user.id === booking.client.id ? booking.provider.id : booking.client.id;
    await notifications.notify(async () => ({
      userId: other,
      type: "BOOKING_CANCELLED",
      title: "Réservation annulée",
      content: `${await shortName(user.id)} a annulé la réservation pour « ${booking.request.title} »`,
      link: links.request(booking.request.id),
    }));
    return this.reload(id);
  }

  private canSee(user: JwtPayload, booking: BookingDetail) {
    return user.role === "ADMIN" || booking.client.id === user.id || booking.provider.id === user.id;
  }

  private async advance(booking: BookingDetail, step: BookingStep, actorId: number) {
    // false = double clic, autre onglet, ou la demande a été annulée entre notre lecture et l'écriture
    if (!(await repo.advance(booking, step, actorId))) throw new AppError(409, CONFLICT_MESSAGE);
    return this.reload(booking.id);
  }

  private async reload(id: number) {
    const updated = await repo.findDetailById(id);
    if (!updated) throw new AppError(404, NOT_FOUND_MESSAGE);
    return updated;
  }
}
