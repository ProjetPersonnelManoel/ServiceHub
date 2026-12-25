import type { BookingStatus, CategoryTree, ProposalStatus, RequestPriority, RequestStatus } from "./types";

// Libellés et mise en forme partagés par les Server et Client Components
// (pas d'import de next/headers ici, sinon un Client Component ne pourrait pas l'utiliser)

export const STATUS_LABELS: Record<RequestStatus, string> = {
  OUVERTE: "Ouverte",
  ATTRIBUEE: "Attribuée",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};

export const PRIORITY_LABELS: Record<RequestPriority, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
  URGENTE: "Urgente",
};

export const PRIORITIES = Object.keys(PRIORITY_LABELS) as RequestPriority[];

export function formatBudget(budget: number | null): string {
  if (budget === null) return "Non précisé";
  return budget.toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
}

// "2027-01-15" → "15 janvier 2027". On lit la date en local (T00:00) pour éviter
// qu'elle recule d'un jour à cause du fuseau horaire
export function formatDay(day: string | null): string {
  if (!day) return "Non précisée";
  return new Date(`${day}T00:00:00`).toLocaleDateString("fr-CA", { dateStyle: "long" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" });
}

// id de catégorie → "Maison › Plomberie"
export function categoryLabels(tree: CategoryTree[]): Map<number, string> {
  const labels = new Map<number, string>();
  for (const root of tree) {
    labels.set(root.id, root.name);
    for (const child of root.children) labels.set(child.id, `${root.name} › ${child.name}`);
  }
  return labels;
}

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  EN_ATTENTE: "En attente",
  ACCEPTEE: "Acceptée",
  REFUSEE: "Refusée",
  RETIREE: "Retirée",
};

export function formatPrice(price: number): string {
  return price.toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
}

export function formatDays(days: number | null): string {
  if (days === null) return "Délai non précisé";
  return days === 1 ? "1 jour" : `${days} jours`;
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  CONFIRMEE: "Confirmée",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};

export const BOOKING_STATUSES = Object.keys(BOOKING_STATUS_LABELS) as BookingStatus[];

// 4.5 → "4,5"
export function formatRating(average: number): string {
  return average.toLocaleString("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatReviewCount(count: number): string {
  return count === 1 ? "1 avis" : `${count} avis`;
}

// "novembre 2026"
export function formatMonth(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-CA", { month: "long", year: "numeric" });
}

// 65.5 → "65,50 $/h"
export function formatHourlyRate(rate: number): string {
  return `${formatPrice(rate)}/h`;
}

export function formatExperience(years: number): string {
  if (years === 0) return "Moins d'un an";
  return years === 1 ? "1 an" : `${years} ans`;
}
