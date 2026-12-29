import { ReviewRepository } from "../repositories/reviews.repositories";
import { BookingRepository } from "../repositories/bookings.repositories";
import { AuthRepository } from "../repositories/auth.repositories";
import { AppError } from "../utils/AppError";
import { NotificationService, links, shortName } from "./notifications.services";
import type { JwtPayload } from "../types/auth.types";
import type { RatingSummary, Review, ReviewCreateRequest, ReviewWithContext } from "../types/reviews.types";

const repo = new ReviewRepository();
const bookingRepo = new BookingRepository();
const authRepo = new AuthRepository();
const notifications = new NotificationService();

export type ProviderReviews = {
  provider: { id: number; firstName: string; lastName: string; city: string };
  summary: RatingSummary;
  reviews: ReviewWithContext[];
};

// Règles : seul le client de la réservation évalue, une seule fois, et seulement une fois
// le service terminé. L'évaluation est définitive (ni modification ni suppression)
export class ReviewService {
  async create(user: JwtPayload, bookingId: number, data: ReviewCreateRequest): Promise<Review> {
    const booking = await bookingRepo.findDetailById(bookingId);
    // 404 pour qui ne participe pas : on ne révèle pas l'existence de la réservation
    const isParticipant = booking && (booking.client.id === user.id || booking.provider.id === user.id);
    if (!booking || !isParticipant) throw new AppError(404, "Réservation introuvable");

    if (booking.client.id !== user.id) {
      throw new AppError(403, "Seul le client peut évaluer le prestataire");
    }
    if (booking.status !== "TERMINEE") {
      throw new AppError(409, "Vous pourrez évaluer le prestataire une fois le service terminé");
    }
    if (booking.review) throw new AppError(409, "Vous avez déjà évalué ce service");

    const review = await repo.createReview(booking.id, data.rating, data.comment);
    await notifications.notify(async () => ({
      userId: booking.provider.id,
      type: "REVIEW_RECEIVED",
      title: `Nouvel avis : ${data.rating}/5`,
      content: `${await shortName(booking.client.id)} a évalué « ${booking.request.title} »`,
      link: links.providerProfile(booking.provider.id),
    }));
    return review;
  }

  // Fiche publique d'un prestataire : note moyenne et évaluations reçues
  async listForProvider(providerId: number): Promise<ProviderReviews> {
    const provider = await authRepo.findUserById(providerId);
    if (!provider || provider.role !== "PRESTATAIRE") throw new AppError(404, "Prestataire introuvable");

    const [summary, reviews] = await Promise.all([
      repo.summaryForProvider(providerId),
      repo.findByProvider(providerId),
    ]);
    // Le nom de famille des clients est abrégé (comme pour les prestataires dans les propositions)
    const anonymized = reviews.map((r) => ({
      ...r,
      client: { firstName: r.client.firstName, lastName: `${r.client.lastName.charAt(0)}.` },
    }));
    const { id, firstName, lastName, city } = provider;
    return { provider: { id, firstName, lastName, city }, summary, reviews: anonymized };
  }
}
