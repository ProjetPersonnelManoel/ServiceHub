import { ProposalRepository } from "../repositories/proposals.repositories";
import { ReviewRepository } from "../repositories/reviews.repositories";
import { RequestRepository } from "../repositories/requests.repositories";
import { RequestService } from "./requests.services";
import { NotificationService, links, safely, shortName } from "./notifications.services";
import { AppError } from "../utils/AppError";
import type { JwtPayload } from "../types/auth.types";
import type { ServiceRequest } from "../types/requests.types";
import type {
  Proposal,
  ProposalCreateRequest,
  ProposalWithRatedProvider,
  ProposalWithRequest,
} from "../types/proposals.types";

const repo = new ProposalRepository();
const reviewRepo = new ReviewRepository();
const requestRepo = new RequestRepository();
const requestService = new RequestService();
const notifications = new NotificationService();

// 120 → "120,00 $"
const money = (amount: number) => amount.toLocaleString("fr-CA", { style: "currency", currency: "CAD" });

const NOT_FOUND_MESSAGE = "Proposition introuvable";

// Règles : un prestataire fait au plus une proposition par demande, sur une demande ouverte ;
// seul l'auteur de la demande accepte ou refuse ; seul le prestataire retire la sienne ;
// une seule proposition acceptée par demande (garanti par la transaction du repository)
export class ProposalService {
  async createProposal(
    user: JwtPayload,
    requestId: number,
    data: ProposalCreateRequest,
  ): Promise<Proposal> {
    const request = await requestRepo.findRequestById(requestId);
    if (!request) throw new AppError(404, "Demande introuvable");
    if (request.status !== "OUVERTE") {
      throw new AppError(409, "Cette demande n'accepte plus de propositions");
    }

    const existing = await repo.findByRequestAndProvider(requestId, user.id);
    let proposal: Proposal;
    if (existing) {
      // Après un retrait, le prestataire peut proposer à nouveau (même ligne, réactivée)
      if (existing.status !== "RETIREE") {
        throw new AppError(409, "Vous avez déjà fait une proposition pour cette demande");
      }
      const resubmitted = await repo.resubmitProposal(existing.id, data);
      if (!resubmitted) throw new AppError(404, NOT_FOUND_MESSAGE);
      proposal = resubmitted;
    } else {
      proposal = await repo.createProposal({ ...data, requestId, providerId: user.id });
    }

    await notifications.notify(async () => ({
      userId: request.clientId,
      type: "PROPOSAL_RECEIVED",
      title: "Nouvelle proposition",
      content: `${await shortName(user.id)} propose ${money(proposal.price)} pour « ${request.title} »`,
      link: links.request(request.id),
    }));
    return proposal;
  }

  // Auteur de la demande et admin : toutes les propositions. Prestataire : seulement la sienne.
  // La visibilité de la demande elle-même est vérifiée par le service des demandes (404 sinon)
  async listForRequest(user: JwtPayload, requestId: number): Promise<ProposalWithRatedProvider[]> {
    const request = await requestService.getRequest(user, requestId);
    const seesAll = request.clientId === user.id || user.role === "ADMIN";
    const proposals = await repo.findByRequest(requestId, seesAll ? undefined : user.id);

    // Note moyenne de chaque prestataire, pour aider le client à choisir (une seule requête)
    const ratings = await reviewRepo.summariesForProviders([...new Set(proposals.map((p) => p.providerId))]);
    return proposals.map((p) => ({
      ...p,
      provider: { ...p.provider, rating: ratings.get(p.providerId) ?? { average: null, count: 0 } },
    }));
  }

  async listMine(user: JwtPayload): Promise<ProposalWithRequest[]> {
    return repo.findByProvider(user.id);
  }

  async withdrawProposal(user: JwtPayload, id: number): Promise<Proposal> {
    const proposal = await repo.findProposalById(id);
    // 404 si ce n'est pas la sienne : on ne révèle pas les propositions des autres
    if (!proposal || proposal.providerId !== user.id) throw new AppError(404, NOT_FOUND_MESSAGE);
    return this.changeStatus(proposal, "EN_ATTENTE", "RETIREE", "Seule une proposition en attente peut être retirée");
  }

  async rejectProposal(user: JwtPayload, id: number): Promise<Proposal> {
    const { proposal, request } = await this.findForRequestOwner(user, id);
    const rejected = await this.changeStatus(
      proposal,
      "EN_ATTENTE",
      "REFUSEE",
      "Seule une proposition en attente peut être refusée",
    );
    await notifications.notify(async () => ({
      userId: proposal.providerId,
      type: "PROPOSAL_REJECTED",
      title: "Proposition refusée",
      content: `Le client n'a pas retenu votre proposition pour « ${request.title} »`,
      link: links.request(request.id),
    }));
    return rejected;
  }

  async acceptProposal(
    user: JwtPayload,
    id: number,
  ): Promise<{ proposal: Proposal; request: ServiceRequest }> {
    const { proposal, request } = await this.findForRequestOwner(user, id);
    if (proposal.status !== "EN_ATTENTE") {
      throw new AppError(409, "Seule une proposition en attente peut être acceptée");
    }
    if (request.status !== "OUVERTE") {
      throw new AppError(409, "Un prestataire a déjà été choisi pour cette demande");
    }

    // Les autres propositions en attente vont être refusées automatiquement : on les note AVANT
    // pour prévenir leurs prestataires (après, on ne les distinguerait plus des refus précédents)
    const others = await safely(async () =>
      (await repo.findByRequest(request.id)).filter((p) => p.id !== proposal.id && p.status === "EN_ATTENTE"),
    );

    // false = une autre acceptation (ou un retrait) est passée entre notre lecture et l'écriture
    const accepted = await repo.acceptProposal(proposal, user.id);
    if (!accepted) {
      throw new AppError(409, "La demande ou la proposition a été modifiée entre-temps, rechargez la page");
    }

    const [updatedProposal, updatedRequest] = await Promise.all([
      repo.findProposalById(id),
      requestRepo.findRequestById(proposal.requestId),
    ]);
    if (!updatedProposal || !updatedRequest) throw new AppError(404, NOT_FOUND_MESSAGE);

    await notifications.notify(async () => [
      {
        userId: proposal.providerId,
        type: "PROPOSAL_ACCEPTED",
        title: "Proposition acceptée",
        content: `Le client a retenu votre proposition pour « ${request.title} ». La réservation est confirmée.`,
        link: links.request(request.id),
      },
      ...others.map((p) => ({
        userId: p.providerId,
        type: "PROPOSAL_REJECTED" as const,
        title: "Proposition non retenue",
        content: `Le client a choisi un autre prestataire pour « ${request.title} »`,
        link: links.request(request.id),
      })),
    ]);
    return { proposal: updatedProposal, request: updatedRequest };
  }

  // La proposition et sa demande, si l'utilisateur est l'auteur de la demande (404 sinon)
  private async findForRequestOwner(user: JwtPayload, id: number) {
    const proposal = await repo.findProposalById(id);
    const request = proposal ? await requestRepo.findRequestById(proposal.requestId) : null;
    if (!proposal || !request || request.clientId !== user.id) {
      throw new AppError(404, NOT_FOUND_MESSAGE);
    }
    return { proposal, request };
  }

  private async changeStatus(
    proposal: Proposal,
    from: Proposal["status"],
    to: Proposal["status"],
    message: string,
  ): Promise<Proposal> {
    if (proposal.status !== from) throw new AppError(409, message);
    if (!(await repo.changeStatus(proposal.id, from, to))) {
      throw new AppError(409, "La proposition a été modifiée entre-temps, rechargez la page");
    }
    const updated = await repo.findProposalById(proposal.id);
    if (!updated) throw new AppError(404, NOT_FOUND_MESSAGE);
    return updated;
  }
}
