import { db } from "../db/connection";
import { bookings, proposals, requests, reviews, users } from "../db/schema";
import { avg, count, desc, eq, inArray } from "drizzle-orm";
import type { RatingSummary, Review, ReviewWithContext } from "../types/reviews.types";

const NO_REVIEW: RatingSummary = { average: null, count: 0 };

// Accès à la base uniquement : les règles (qui peut évaluer, quand) sont dans le service.
// Le prestataire noté se retrouve par la réservation → la proposition acceptée → providerId
export class ReviewRepository {
  // La contrainte UNIQUE sur booking_id empêche deux évaluations, même envoyées en même temps
  // (l'erreur ER_DUP_ENTRY devient un 409 dans errorHandler)
  async createReview(bookingId: number, rating: number, comment: string | null): Promise<Review> {
    const [{ id }] = await db.insert(reviews).values({ bookingId, rating, comment }).$returningId();
    const [review] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    return review;
  }

  // Évaluations reçues par un prestataire, des plus récentes aux plus anciennes
  async findByProvider(providerId: number): Promise<ReviewWithContext[]> {
    const rows = await db
      .select({
        review: reviews,
        client: { firstName: users.firstName, lastName: users.lastName },
        request: { id: requests.id, title: requests.title },
      })
      .from(reviews)
      .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
      .innerJoin(proposals, eq(proposals.id, bookings.proposalId))
      .innerJoin(requests, eq(requests.id, proposals.requestId))
      .innerJoin(users, eq(users.id, requests.clientId))
      .where(eq(proposals.providerId, providerId))
      .orderBy(desc(reviews.createdAt), desc(reviews.id));
    return rows.map((r) => ({ ...r.review, client: r.client, request: r.request }));
  }

  // Note moyenne de plusieurs prestataires en une seule requête (GROUP BY).
  // Sert à afficher la note à côté de chaque proposition reçue
  async summariesForProviders(providerIds: number[]): Promise<Map<number, RatingSummary>> {
    const summaries = new Map(providerIds.map((id) => [id, NO_REVIEW]));
    if (providerIds.length === 0) return summaries;

    const rows = await db
      .select({ providerId: proposals.providerId, average: avg(reviews.rating), count: count() })
      .from(reviews)
      .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
      .innerJoin(proposals, eq(proposals.id, bookings.proposalId))
      .where(inArray(proposals.providerId, providerIds))
      .groupBy(proposals.providerId);

    for (const row of rows) {
      // AVG() renvoie une chaîne ("4.5000") : on la convertit et on arrondit à 1 décimale
      summaries.set(row.providerId, {
        average: row.average === null ? null : Math.round(Number(row.average) * 10) / 10,
        count: row.count,
      });
    }
    return summaries;
  }

  async summaryForProvider(providerId: number): Promise<RatingSummary> {
    return (await this.summariesForProviders([providerId])).get(providerId) ?? NO_REVIEW;
  }
}
