import { db } from "../db/connection";
import { bookings, proposals, requestEvents, requests } from "../db/schema";
import { and, asc, count, desc, eq, gte, inArray, like, lte, or, type SQL } from "drizzle-orm";
import type {
  RequestCreateRequest,
  RequestEvent,
  RequestListQuery,
  RequestStatus,
  RequestUpdateRequest,
  ServiceRequest,
} from "../types/requests.types";

// Filtres de la liste : ceux de l'URL + ceux imposés par le service
// (ex. status "OUVERTE" pour les prestataires, clientId pour "mes demandes")
export type RequestFilters = RequestListQuery & {
  status?: RequestStatus;
  clientId?: number;
};

// Dans un LIKE, % et _ sont des jokers : on les neutralise pour chercher le texte tel quel
// ("100%" doit chercher "100%", pas "100 suivi de n'importe quoi")
const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

// Levée dans une transaction pour tout annuler (rollback) quand une condition n'est plus remplie
class CancelRollback extends Error {}

// Accès à la base uniquement : les règles métier (propriétaire, transitions de statut,
// catégorie valide) sont dans le service
export class RequestRepository {
  async findRequestById(id: number): Promise<ServiceRequest | null> {
    const [request] = await db
      .select()
      .from(requests)
      .where(eq(requests.id, id))
      .limit(1);
    return request ?? null;
  }

  // Liste filtrée et paginée, des plus récentes aux plus anciennes
  async findRequests(
    filters: RequestFilters,
  ): Promise<{ requests: ServiceRequest[]; total: number }> {
    // On n'ajoute une condition que si le filtre est présent
    const conditions: SQL[] = [];
    if (filters.status) conditions.push(eq(requests.status, filters.status));
    if (filters.clientId) conditions.push(eq(requests.clientId, filters.clientId));
    if (filters.categoryId) conditions.push(eq(requests.categoryId, filters.categoryId));
    if (filters.priority) conditions.push(eq(requests.priority, filters.priority));
    if (filters.budgetMin !== undefined) conditions.push(gte(requests.budget, filters.budgetMin));
    if (filters.budgetMax !== undefined) conditions.push(lte(requests.budget, filters.budgetMax));
    if (filters.location) {
      conditions.push(like(requests.location, `%${escapeLike(filters.location)}%`));
    }
    if (filters.q) {
      // Mot-clé cherché dans le titre OU la description
      const pattern = `%${escapeLike(filters.q)}%`;
      conditions.push(or(like(requests.title, pattern), like(requests.description, pattern))!);
    }
    const where = conditions.length ? and(...conditions) : undefined;

    // Deux requêtes en parallèle : la page demandée + le nombre total (pour la pagination)
    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(requests)
        .where(where)
        .orderBy(desc(requests.createdAt), desc(requests.id))
        .limit(filters.limit)
        .offset((filters.page - 1) * filters.limit),
      db.select({ total: count() }).from(requests).where(where),
    ]);

    return { requests: rows, total };
  }

  // Création + premier événement d'historique (null → OUVERTE).
  // Transaction : les deux insertions réussissent ensemble ou sont annulées ensemble
  async createRequest(
    data: RequestCreateRequest & { clientId: number },
  ): Promise<ServiceRequest> {
    const id = await db.transaction(async (tx) => {
      const [result] = await tx.insert(requests).values(data).$returningId();
      await tx.insert(requestEvents).values({
        requestId: result.id,
        actorId: data.clientId,
        oldStatus: null,
        newStatus: "OUVERTE",
      });
      return result.id;
    });

    const request = await this.findRequestById(id);
    if (!request) throw new Error("Failed to create request");
    return request;
  }

  // Le service vérifie avant : la demande existe, l'utilisateur est le propriétaire,
  // le statut permet la modification et data n'est pas vide
  async updateRequest(
    id: number,
    data: RequestUpdateRequest,
  ): Promise<ServiceRequest | null> {
    await db.update(requests).set(data).where(eq(requests.id, id));
    return this.findRequestById(id);
  }

  // Changement de statut + événement d'historique, dans une transaction.
  // "WHERE status = from" : si quelqu'un a changé le statut entre-temps (ex. deux clics
  // sur "Annuler"), rien n'est modifié et la méthode renvoie false → le service répond 409
  async changeStatus(
    id: number,
    from: RequestStatus,
    to: RequestStatus,
    actorId: number,
  ): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [result] = await tx
        .update(requests)
        .set({ status: to })
        .where(and(eq(requests.id, id), eq(requests.status, from)));

      if (result.affectedRows === 0) return false;

      await tx.insert(requestEvents).values({
        requestId: id,
        actorId,
        oldStatus: from,
        newStatus: to,
      });
      return true;
    });
  }

  // Annulation, tout ou rien (transaction) :
  //   1. la demande passe de "from" (OUVERTE ou ATTRIBUEE) à ANNULEE
  //   2. le changement est historisé
  //   3. les propositions encore en attente sont refusées
  //   4. si un prestataire avait été choisi (ATTRIBUEE), sa réservation CONFIRMEE est annulée
  // Renvoie false (et rien n'est modifié) si la demande ou la réservation a changé entre-temps
  async cancelRequest(id: number, from: RequestStatus, actorId: number): Promise<boolean> {
    try {
      await db.transaction(async (tx) => {
        const [requestUpdate] = await tx
          .update(requests)
          .set({ status: "ANNULEE" })
          .where(and(eq(requests.id, id), eq(requests.status, from)));
        if (requestUpdate.affectedRows === 0) throw new CancelRollback();

        await tx.insert(requestEvents).values({
          requestId: id,
          actorId,
          oldStatus: from,
          newStatus: "ANNULEE",
        });

        await tx
          .update(proposals)
          .set({ status: "REFUSEE" })
          .where(and(eq(proposals.requestId, id), eq(proposals.status, "EN_ATTENTE")));

        if (from === "ATTRIBUEE") {
          const [bookingUpdate] = await tx
            .update(bookings)
            .set({ status: "ANNULEE" })
            .where(
              and(
                eq(bookings.status, "CONFIRMEE"),
                inArray(
                  bookings.proposalId,
                  tx.select({ id: proposals.id }).from(proposals).where(eq(proposals.requestId, id)),
                ),
              ),
            );
          if (bookingUpdate.affectedRows === 0) throw new CancelRollback();
        }
      });
      return true;
    } catch (error) {
      if (error instanceof CancelRollback) return false;
      throw error;
    }
  }

  // Historique dans l'ordre chronologique (id en second : deux événements à la même milliseconde)
  async findHistory(requestId: number): Promise<RequestEvent[]> {
    return db
      .select()
      .from(requestEvents)
      .where(eq(requestEvents.requestId, requestId))
      .orderBy(asc(requestEvents.createdAt), asc(requestEvents.id));
  }
}
