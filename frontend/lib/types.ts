// Miroir de toPublicUser() côté backend (le hash n'est jamais renvoyé)
export type Role = "CLIENT" | "PRESTATAIRE" | "ADMIN";

export interface User {
  id: number;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  city: string;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

// État renvoyé par les actions de formulaire (useActionState)
export interface FormState {
  message?: string;
  // Message de confirmation (ex. "Mot de passe modifié")
  success?: string;
  errors?: Record<string, string[] | undefined>;
  // Valeurs saisies, pour ne pas vider le formulaire en cas d'erreur
  values?: Record<string, string>;
}

// Miroir de categories.types.ts côté backend (parentId null = catégorie principale)
export interface Category {
  id: number;
  name: string;
  parentId: number | null;
}

// Catégorie principale avec ses sous-catégories (réponse de GET /api/categories)
export interface CategoryTree extends Category {
  children: Category[];
}

// ----- Demandes de service (miroir de requests.types.ts côté backend) -----

export type RequestStatus = "OUVERTE" | "ATTRIBUEE" | "EN_COURS" | "TERMINEE" | "ANNULEE";
export type RequestPriority = "BASSE" | "NORMALE" | "HAUTE" | "URGENTE";

export interface ServiceRequest {
  id: number;
  clientId: number;
  categoryId: number;
  title: string;
  description: string;
  location: string | null;
  budget: number | null;
  priority: RequestPriority;
  desiredDate: string | null; // "AAAA-MM-JJ"
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

// Changement de statut (historique)
export interface RequestEvent {
  id: number;
  requestId: number;
  actorId: number | null;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  createdAt: string;
}

// Réponse de GET /api/requests et /api/requests/mine
export interface PaginatedRequests {
  requests: ServiceRequest[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

// ----- Propositions des prestataires (miroir de proposals.types.ts côté backend) -----

export type ProposalStatus = "EN_ATTENTE" | "ACCEPTEE" | "REFUSEE" | "RETIREE";

export interface Proposal {
  id: number;
  requestId: number;
  providerId: number;
  price: number;
  message: string | null;
  estimatedDays: number | null;
  status: ProposalStatus;
  createdAt: string;
}

// Vue du client : avec les infos publiques du prestataire
export interface ProposalWithProvider extends Proposal {
  provider: { id: number; firstName: string; lastName: string; city: string };
}

// "Mes propositions" du prestataire : avec la demande concernée
export interface ProposalWithRequest extends Proposal {
  request: { id: number; title: string; status: RequestStatus };
}

// ----- Réservations -----
export type BookingStatus = "CONFIRMEE" | "EN_COURS" | "TERMINEE" | "ANNULEE";

// Infos publiques d'un utilisateur (ni email ni mot de passe)
export interface PublicUser {
  id: number;
  firstName: string;
  lastName: string;
  city: string;
}

// Réservation telle que renvoyée par l'API : avec la demande, le prix convenu et les deux parties
export interface Booking {
  id: number;
  proposalId: number;
  status: BookingStatus;
  startedAt: string | null;
  completedAt: string | null;
  request: {
    id: number;
    title: string;
    status: RequestStatus;
    location: string | null;
    desiredDate: string | null;
  };
  proposal: { id: number; price: number; estimatedDays: number | null };
  client: PublicUser;
  provider: PublicUser;
}
