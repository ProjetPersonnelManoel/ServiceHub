import type { requestEvents, requests } from "../db/schema";

// Déduit de la table Drizzle : suit automatiquement le schéma
// Nommé ServiceRequest pour éviter le conflit avec le type Request d'Express / Fetch
export type ServiceRequest = typeof requests.$inferSelect;

export type RequestStatus = ServiceRequest["status"];
export type RequestPriority = ServiceRequest["priority"];

// Historique des transitions de statut (table request_events)
export type RequestEvent = typeof requestEvents.$inferSelect;

// Réponse paginée de GET /api/requests
export interface PaginatedRequests {
  requests: ServiceRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Déduits des schémas Zod (source unique de vérité pour les entrées HTTP)
export type {
  RequestCreateRequest,
  RequestListQuery,
  RequestUpdateRequest,
} from "../validation/requests.validation";
