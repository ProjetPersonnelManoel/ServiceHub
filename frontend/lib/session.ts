import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "./types";

export const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3001";
export const AUTH_COOKIE = "token";

// Vérification réelle de la session (Server Components) : le backend valide le JWT
// et vérifie que le compte existe toujours. Renvoie null si non connecté.
// cache() : la mise en page et la page l'appellent toutes les deux, un seul appel au backend par requête
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  if (!token) return null;

  const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
    headers: { Cookie: `${AUTH_COOKIE}=${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;

  const { user } = (await res.json()) as { user: User };
  return user;
});

// Appel au backend depuis un Server Component en transmettant le cookie de session
// (le navigateur ne l'envoie pas lui-même : c'est le serveur Next qui appelle Express)
export async function backendFetch(path: string): Promise<Response> {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  return fetch(`${BACKEND_URL}/api${path}`, {
    headers: token ? { Cookie: `${AUTH_COOKIE}=${token}` } : {},
    cache: "no-store",
  });
}
