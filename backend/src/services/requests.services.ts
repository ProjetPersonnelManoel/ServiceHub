import { RequestRepository, type RequestFilters } from "../repositories/requests.repositories";
import { CategoryRepository } from "../repositories/categories.repositories";
import { ProposalRepository } from "../repositories/proposals.repositories";
import { AppError } from "../utils/AppError";
import { NotificationService, links, safely } from "./notifications.services";
import type { JwtPayload } from "../types/auth.types";
import type {
  PaginatedRequests,
  RequestCreateRequest,
  RequestEvent,
  RequestListQuery,
  RequestStatus,
  RequestUpdateRequest,
  ServiceRequest,
} from "../types/requests.types";

const repo = new RequestRepository();
const categoryRepo = new CategoryRepository();
const proposalRepo = new ProposalRepository();
const notifications = new NotificationService();

const NOT_FOUND_MESSAGE = "Demande introuvable";

// Transitions de statut autorisées : depuis un statut, vers lesquels peut-on aller ?
// Défini une seule fois ici, réutilisé plus tard par les modules Propositions et Réservations
export const STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  OUVERTE: ["ATTRIBUEE", "ANNULEE"],
  ATTRIBUEE: ["EN_COURS", "ANNULEE"],
  EN_COURS: ["TERMINEE"],
  TERMINEE: [],
  ANNULEE: [],
};

// Règles : seul le propriétaire modifie ou annule sa demande, uniquement quand le statut le permet ;
// la catégorie doit être une sous-catégorie existante ; chaque changement de statut est historisé
export class RequestService {
  async createRequest(user: JwtPayload, data: RequestCreateRequest): Promise<ServiceRequest> {
    await this.assertValidCategory(data.categoryId);
    // clientId vient du cookie (req.user), jamais du corps de la requête
    return repo.createRequest({ ...data, clientId: user.id });
  }

  // Demandes ouvertes, consultées par les prestataires (et l'admin)
  async listOpenRequests(filters: RequestListQuery): Promise<PaginatedRequests> {
    return this.paginate({ ...filters, status: "OUVERTE" }, filters);
  }

  // "Mes demandes" : toutes celles du client connecté, quel que soit leur statut
  async listMyRequests(user: JwtPayload, filters: RequestListQuery): Promise<PaginatedRequests> {
    return this.paginate({ ...filters, clientId: user.id }, filters);
  }

  async getRequest(user: JwtPayload, id: number): Promise<ServiceRequest> {
    return this.findVisibleOrFail(user, id);
  }

  async updateRequest(
    user: JwtPayload,
    id: number,
    data: RequestUpdateRequest,
  ): Promise<ServiceRequest> {
    const request = await this.findVisibleOrFail(user, id);
    this.assertOwner(user, request);
    if (request.status !== "OUVERTE") {
      throw new AppError(409, "Une demande ne peut être modifiée que tant qu'elle est ouverte");
    }
    if (data.categoryId !== undefined && data.categoryId !== request.categoryId) {
      await this.assertValidCategory(data.categoryId);
    }

    const updated = await repo.updateRequest(id, data);
    if (!updated) throw new AppError(404, NOT_FOUND_MESSAGE);
    return updated;
  }

  async cancelRequest(user: JwtPayload, id: number): Promise<ServiceRequest> {
    const request = await this.findVisibleOrFail(user, id);
    this.assertOwner(user, request);
    if (!STATUS_TRANSITIONS[request.status].includes("ANNULEE")) {
      throw new AppError(
        409,
        request.status === "EN_COURS"
          ? "Le service a commencé : la demande ne peut plus être annulée"
          : "Cette demande ne peut plus être annulée",
      );
    }

    // Prestataires concernés : propositions en attente, ou celui qui avait été retenu
    const concerned = await safely(async () =>
      (await proposalRepo.findByRequest(request.id)).filter((p) => p.status === "EN_ATTENTE" || p.status === "ACCEPTEE"),
    );

    // Annule aussi ce qui en dépend : propositions en attente refusées, réservation annulée
    if (!(await repo.cancelRequest(request.id, request.status, user.id))) {
      throw new AppError(409, "La demande a été modifiée entre-temps, rechargez la page");
    }
    const updated = await repo.findRequestById(request.id);
    if (!updated) throw new AppError(404, NOT_FOUND_MESSAGE);

    // Les prestataires qui ont proposé gardent l'accès à la demande annulée : le lien y mène
    await notifications.notify(async () =>
      concerned.map((p) => ({
        userId: p.providerId,
        type: "REQUEST_CANCELLED" as const,
        title: "Demande annulée",
        content: `Le client a annulé « ${request.title} »${p.status === "ACCEPTEE" ? " : la réservation est annulée" : ""}`,
        link: links.request(request.id),
      })),
    );
    return updated;
  }

  // Historique : réservé au propriétaire et à l'administrateur
  async getHistory(user: JwtPayload, id: number): Promise<RequestEvent[]> {
    const request = await this.findVisibleOrFail(user, id);
    if (user.role !== "ADMIN") this.assertOwner(user, request);
    return repo.findHistory(id);
  }

  // Seul point d'entrée pour changer un statut : vérifie la transition, puis historise.
  // (l'annulation a sa propre méthode : elle touche aussi les propositions et la réservation)
  async changeStatus(
    request: ServiceRequest,
    to: RequestStatus,
    actorId: number,
  ): Promise<ServiceRequest> {
    if (!STATUS_TRANSITIONS[request.status].includes(to)) {
      throw new AppError(409, `Impossible de passer une demande de ${request.status} à ${to}`);
    }
    // false = le statut a changé entre notre lecture et la mise à jour (ex. double clic)
    const changed = await repo.changeStatus(request.id, request.status, to, actorId);
    if (!changed) {
      throw new AppError(409, "La demande a été modifiée entre-temps, rechargez la page");
    }

    const updated = await repo.findRequestById(request.id);
    if (!updated) throw new AppError(404, NOT_FOUND_MESSAGE);
    return updated;
  }

  private async paginate(
    filters: RequestFilters,
    { page, limit }: RequestListQuery,
  ): Promise<PaginatedRequests> {
    const { requests, total } = await repo.findRequests(filters);
    return {
      requests,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Qui voit une demande : son propriétaire, l'admin, les prestataires tant qu'elle est ouverte,
  // et ensuite ceux qui ont fait une proposition (le prestataire retenu suit ainsi "sa" demande).
  // Sinon 404 (et pas 403) : on ne révèle pas l'existence d'une demande qu'on ne peut pas voir
  private async findVisibleOrFail(user: JwtPayload, id: number): Promise<ServiceRequest> {
    const request = await repo.findRequestById(id);
    if (!request) throw new AppError(404, NOT_FOUND_MESSAGE);

    if (request.clientId === user.id || user.role === "ADMIN") return request;
    if (user.role === "PRESTATAIRE") {
      if (request.status === "OUVERTE") return request;
      if (await proposalRepo.findByRequestAndProvider(id, user.id)) return request;
    }
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }

  private assertOwner(user: JwtPayload, request: ServiceRequest) {
    if (request.clientId !== user.id) {
      throw new AppError(403, "Seul l'auteur de la demande peut faire cette action");
    }
  }

  // La catégorie doit exister ET être une sous-catégorie ("Plomberie", pas "Maison")
  private async assertValidCategory(categoryId: number) {
    const category = await categoryRepo.getCategoryById(categoryId);
    if (!category) throw new AppError(400, "Catégorie introuvable");
    if (category.parentId === null) {
      throw new AppError(400, "Choisissez une sous-catégorie (ex. Plomberie plutôt que Maison)");
    }
  }
}
