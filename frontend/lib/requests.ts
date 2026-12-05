import { backendFetch } from "./session";
import type { PaginatedRequests, RequestEvent, ServiceRequest } from "./types";

// Lecture des demandes depuis les Server Components (le cookie est transmis par backendFetch).
// Les écritures (créer, modifier, annuler) se font depuis le navigateur avec apiFetch.

// Filtres de l'URL (?page=2&q=fuite...) transmis tels quels au backend, qui les valide
export type RequestSearchParams = Record<string, string | string[] | undefined>;

function toQueryString(params: RequestSearchParams): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.trim() !== "") query.set(key, value.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

// Résultat d'une liste : les demandes, ou le message d'erreur du backend (ex. filtre invalide)
export type ListResult =
  | { ok: true; data: PaginatedRequests }
  | { ok: false; message: string; errors?: Record<string, string[] | undefined> };

async function list(path: string, params: RequestSearchParams): Promise<ListResult> {
  const res = await backendFetch(`${path}${toQueryString(params)}`);
  const body = await res.json().catch(() => ({}));
  if (res.status === 400) return { ok: false, message: body.message, errors: body.errors };
  if (!res.ok) throw new Error("Impossible de charger les demandes");
  return { ok: true, data: body as PaginatedRequests };
}

// Demandes ouvertes (prestataires, admin)
export const getOpenRequests = (params: RequestSearchParams) => list("/requests", params);

// Mes demandes (client)
export const getMyRequests = (params: RequestSearchParams) => list("/requests/mine", params);

// null si la demande n'existe pas ou n'est pas visible (le backend répond 404)
export async function getRequest(id: number): Promise<ServiceRequest | null> {
  const res = await backendFetch(`/requests/${id}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error("Impossible de charger la demande");
  const { request } = (await res.json()) as { request: ServiceRequest };
  return request;
}

// null si l'utilisateur n'a pas accès à l'historique (seuls l'auteur et l'admin l'ont)
export async function getRequestHistory(id: number): Promise<RequestEvent[] | null> {
  const res = await backendFetch(`/requests/${id}/history`);
  if (res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new Error("Impossible de charger l'historique");
  const { events } = (await res.json()) as { events: RequestEvent[] };
  return events;
}
