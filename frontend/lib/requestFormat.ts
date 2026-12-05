import type { CategoryTree, RequestPriority, RequestStatus } from "./types";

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
