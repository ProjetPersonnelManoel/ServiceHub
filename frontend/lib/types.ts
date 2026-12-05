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
