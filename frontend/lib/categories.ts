import { BACKEND_URL } from "./session";
import type { CategoryTree } from "./types";

// Arbre des catégories (Server Components). Route publique : pas besoin du cookie.
export async function getCategoryTree(): Promise<CategoryTree[]> {
  const res = await fetch(`${BACKEND_URL}/api/categories`, { cache: "no-store" });
  if (!res.ok) throw new Error("Impossible de charger les catégories");

  const { categories } = (await res.json()) as { categories: CategoryTree[] };
  return categories;
}
