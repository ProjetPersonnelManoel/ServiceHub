import { db } from "../db/connection";
import { bookings, proposals, requestEvents, requests, users } from "../db/schema";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import type {
  Proposal,
  ProposalCreateRequest,
  ProposalStatus,
  ProposalWithProvider,
  ProposalWithRequest,
} from "../types/proposals.types";

// Levée dans une transaction pour tout annuler (rollback) quand une condition n'est plus remplie
class ConflictRollback extends Error {}

// Accès à la base uniquement : les règles métier (qui peut proposer, accepter…) sont dans le service
export class ProposalRepository {
  async findProposalById(id: number): Promise<Proposal | null> {
    const [proposal] = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    return proposal ?? null;
  }

  // La contrainte unique (request_id, provider_id) garantit qu'il y en a au plus une
  async findByRequestAndProvider(requestId: number, providerId: number): Promise<Proposal | null> {
    const [proposal] = await db
      .select()
      .from(proposals)
      .where(and(eq(proposals.requestId, requestId), eq(proposals.providerId, providerId)))
      .limit(1);
    return proposal ?? null;
  }

  // Propositions d'une demande avec le prestataire (jointure : un seul aller-retour à la base).
  // providerId : pour qu'un prestataire ne voie que la sienne
  async findByRequest(requestId: number, providerId?: number): Promise<ProposalWithProvider[]> {
    const rows = await db
      .select({
        proposal: proposals,
        provider: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          city: users.city,
        },
      })
      .from(proposals)
      .innerJoin(users, eq(users.id, proposals.providerId))
      .where(
        and(
          eq(proposals.requestId, requestId),
          providerId ? eq(proposals.providerId, providerId) : undefined,
        ),
      )
      .orderBy(asc(proposals.createdAt), asc(proposals.id));
    return rows.map((r) => ({ ...r.proposal, provider: r.provider }));
  }

  // "Mes propositions" d'un prestataire, avec le titre et le statut de chaque demande
  async findByProvider(providerId: number): Promise<ProposalWithRequest[]> {
    const rows = await db
      .select({
        proposal: proposals,
        request: { id: requests.id, title: requests.title, status: requests.status },
      })
      .from(proposals)
      .innerJoin(requests, eq(requests.id, proposals.requestId))
      .where(eq(proposals.providerId, providerId))
      .orderBy(desc(proposals.createdAt), desc(proposals.id));
    return rows.map((r) => ({ ...r.proposal, request: r.request }));
  }

  async createProposal(
    data: ProposalCreateRequest & { requestId: number; providerId: number },
  ): Promise<Proposal> {
    const [result] = await db.insert(proposals).values(data).$returningId();
    const proposal = await this.findProposalById(result.id);
    if (!proposal) throw new Error("Failed to create proposal");
    return proposal;
  }

  // Nouvelle proposition après un retrait : la contrainte unique interdit une 2e ligne,
  // on réactive donc l'ancienne avec les nouvelles valeurs
  async resubmitProposal(id: number, data: ProposalCreateRequest): Promise<Proposal | null> {
    await db
      .update(proposals)
      .set({
        price: data.price,
        message: data.message ?? null,
        estimatedDays: data.estimatedDays ?? null,
        status: "EN_ATTENTE",
      })
      .where(and(eq(proposals.id, id), eq(proposals.status, "RETIREE")));
    return this.findProposalById(id);
  }

  // "WHERE status = from" : false si le statut a changé entre-temps (double clic, autre onglet)
  async changeStatus(id: number, from: ProposalStatus, to: ProposalStatus): Promise<boolean> {
    const [result] = await db
      .update(proposals)
      .set({ status: to })
      .where(and(eq(proposals.id, id), eq(proposals.status, from)));
    return result.affectedRows > 0;
  }

  // Acceptation, tout ou rien (transaction) :
  //   1. la demande passe de OUVERTE à ATTRIBUEE   (c'est ce qui garantit UNE seule acceptation)
  //   2. la proposition passe de EN_ATTENTE à ACCEPTEE
  //   3. les autres propositions en attente passent à REFUSEE
  //   4. le changement de statut de la demande est historisé
  //   5. une réservation CONFIRMEE est créée
  // Renvoie false (et rien n'est modifié) si la demande ou la proposition a changé entre-temps
  async acceptProposal(proposal: Proposal, actorId: number): Promise<boolean> {
    try {
      await db.transaction(async (tx) => {
        const [requestUpdate] = await tx
          .update(requests)
          .set({ status: "ATTRIBUEE" })
          .where(and(eq(requests.id, proposal.requestId), eq(requests.status, "OUVERTE")));
        if (requestUpdate.affectedRows === 0) throw new ConflictRollback();

        const [proposalUpdate] = await tx
          .update(proposals)
          .set({ status: "ACCEPTEE" })
          .where(and(eq(proposals.id, proposal.id), eq(proposals.status, "EN_ATTENTE")));
        if (proposalUpdate.affectedRows === 0) throw new ConflictRollback();

        await tx
          .update(proposals)
          .set({ status: "REFUSEE" })
          .where(
            and(
              eq(proposals.requestId, proposal.requestId),
              eq(proposals.status, "EN_ATTENTE"),
              ne(proposals.id, proposal.id),
            ),
          );

        await tx.insert(requestEvents).values({
          requestId: proposal.requestId,
          actorId,
          oldStatus: "OUVERTE",
          newStatus: "ATTRIBUEE",
        });

        await tx.insert(bookings).values({ proposalId: proposal.id });
      });
      return true;
    } catch (error) {
      if (error instanceof ConflictRollback) return false;
      throw error;
    }
  }
}
