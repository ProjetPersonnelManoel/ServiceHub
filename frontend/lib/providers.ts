import { backendFetch } from "./session";
import type { ProviderPublicProfile, ProviderReviews } from "./types";

// Fiche publique d'un prestataire. null : id invalide, ou l'utilisateur n'est pas un prestataire
export async function getProvider(providerId: number): Promise<ProviderPublicProfile | null> {
  const res = await backendFetch(`/providers/${providerId}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error("Impossible de charger le prestataire");
  return (await res.json()) as ProviderPublicProfile;
}

// Évaluations d'un prestataire. null : id invalide, ou l'utilisateur n'est pas un prestataire
export async function getProviderReviews(providerId: number): Promise<ProviderReviews | null> {
  const res = await backendFetch(`/providers/${providerId}/reviews`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error("Impossible de charger les évaluations");
  return (await res.json()) as ProviderReviews;
}
