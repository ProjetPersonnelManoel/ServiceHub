import { db } from "../db/connection";
import { bookings, proposals, requestEvents, requests, reviews, users } from "../db/schema";
import { alias } from "drizzle-orm/mysql-core";
import { and, desc, eq, or, type SQL } from "drizzle-orm";
import type { Booking, BookingDetail, BookingStatus } from "../types/bookings.types";
import type { RequestStatus } from "../types/requests.types";

// La table users est jointe deux fois (client ET prestataire) : il faut deux alias
const client = alias(users, "client");
const provider = alias(users, "provider");

// Levée dans une transaction pour tout annuler (rollback) quand une condition n'est plus remplie
class ConflictRollback extends Error {}

// Une étape du cycle de vie : la réservation ET la demande changent ensemble
export type BookingStep = {
  from: BookingStatus;
  to: BookingStatus;
  requestFrom: RequestStatus;
  requestTo: RequestStatus;
  set?: Partial<Pick<Booking, "startedAt" | "completedAt">>;
};

// Accès à la base uniquement : les règles métier (qui peut démarrer, terminer…) sont dans le service
export class BookingRepository {
  // Réservation → proposition → demande → client, et proposition → prestataire.
  // Un seul aller-retour à la base pour tout ce que la page affiche
  private selectDetails(where: SQL | undefined) {
    return db
      .select({
        booking: bookings,
        request: {
          id: requests.id,
          title: requests.title,
          status: requests.status,
          location: requests.location,
          desiredDate: requests.desiredDate,
        },
        proposal: { id: proposals.id, price: proposals.price, estimatedDays: proposals.estimatedDays },
        client: { id: client.id, firstName: client.firstName, lastName: client.lastName, city: client.city },
        provider: {
          id: provider.id,
          firstName: provider.firstName,
          lastName: provider.lastName,
          city: provider.city,
        },
        // LEFT JOIN : Drizzle renvoie review = null quand il n'y a pas d'évaluation
        review: { id: reviews.id, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt },
      })
      .from(bookings)
      .innerJoin(proposals, eq(proposals.id, bookings.proposalId))
      .innerJoin(requests, eq(requests.id, proposals.requestId))
      .innerJoin(client, eq(client.id, requests.clientId))
      .innerJoin(provider, eq(provider.id, proposals.providerId))
      .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
      .where(where)
      .orderBy(desc(bookings.id));
  }

  private toDetail(row: Awaited<ReturnType<BookingRepository["selectDetails"]>>[number]): BookingDetail {
    const { booking, ...joined } = row;
    return { ...booking, ...joined };
  }

  async findDetailById(id: number): Promise<BookingDetail | null> {
    const [row] = await this.selectDetails(eq(bookings.id, id)).limit(1);
    return row ? this.toDetail(row) : null;
  }

  // Une demande a au plus une réservation (une seule proposition acceptée)
  async findDetailByRequest(requestId: number): Promise<BookingDetail | null> {
    const [row] = await this.selectDetails(eq(proposals.requestId, requestId)).limit(1);
    return row ? this.toDetail(row) : null;
  }

  // "Mes réservations" : celles où l'utilisateur est le client OU le prestataire
  async findForUser(userId: number, status?: BookingStatus): Promise<BookingDetail[]> {
    const rows = await this.selectDetails(
      and(
        or(eq(requests.clientId, userId), eq(proposals.providerId, userId)),
        status ? eq(bookings.status, status) : undefined,
      ),
    );
    return rows.map((r) => this.toDetail(r));
  }

  // Toutes les réservations (admin)
  async findAll(status?: BookingStatus): Promise<BookingDetail[]> {
    const rows = await this.selectDetails(status ? eq(bookings.status, status) : undefined);
    return rows.map((r) => this.toDetail(r));
  }

  // Démarrer ou terminer, tout ou rien (transaction) :
  //   1. la réservation passe de step.from à step.to (+ date de début ou de fin)
  //   2. la demande passe de step.requestFrom à step.requestTo
  //   3. le changement de statut de la demande est historisé
  // Renvoie false (et rien n'est modifié) si l'une ou l'autre a changé entre-temps
  async advance(booking: BookingDetail, step: BookingStep, actorId: number): Promise<boolean> {
    try {
      await db.transaction(async (tx) => {
        const [bookingUpdate] = await tx
          .update(bookings)
          .set({ status: step.to, ...step.set })
          .where(and(eq(bookings.id, booking.id), eq(bookings.status, step.from)));
        if (bookingUpdate.affectedRows === 0) throw new ConflictRollback();

        const [requestUpdate] = await tx
          .update(requests)
          .set({ status: step.requestTo })
          .where(and(eq(requests.id, booking.request.id), eq(requests.status, step.requestFrom)));
        if (requestUpdate.affectedRows === 0) throw new ConflictRollback();

        await tx.insert(requestEvents).values({
          requestId: booking.request.id,
          actorId,
          oldStatus: step.requestFrom,
          newStatus: step.requestTo,
        });
      });
      return true;
    } catch (error) {
      if (error instanceof ConflictRollback) return false;
      throw error;
    }
  }
}
