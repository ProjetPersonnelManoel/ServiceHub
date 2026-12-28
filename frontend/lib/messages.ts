import { cache } from "react";
import { backendFetch } from "./session";
import type { Inbox } from "./types";

// Lecture depuis les Server Components (cookie transmis par backendFetch).
// Lire un fil et envoyer un message se font depuis le navigateur (MessageThread, avec apiFetch)

const EMPTY: Inbox = { conversations: [], unreadTotal: 0 };

// Conversations de l'utilisateur connecté + total des non lus.
// cache() : la mise en page (badge du menu) et la page l'appellent, un seul appel au backend.
// Admin (403) ou session expirée (401) : boîte vide plutôt qu'une erreur
export const getInbox = cache(async (): Promise<Inbox> => {
  const res = await backendFetch("/conversations");
  if (res.status === 401 || res.status === 403) return EMPTY;
  if (!res.ok) throw new Error("Impossible de charger vos messages");
  return (await res.json()) as Inbox;
});
