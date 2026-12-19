import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import type { CategoryTree } from "@/lib/types";
import { CategoryManager } from "./CategoryManager";

export const metadata: Metadata = { title: "Catégories" };

export default async function CategoriesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/categories");

  const categories = await getCategoryTree();
  const isAdmin = user.role === "ADMIN";

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Catégories</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        {isAdmin
          ? "Créez, renommez, déplacez ou supprimez les catégories de services."
          : "Les types de services proposés sur ServiceHub."}
      </p>

      {/* Le backend vérifie aussi le rôle : masquer les boutons n'est qu'un confort d'affichage */}
      {isAdmin ? (
        <CategoryManager categories={categories} />
      ) : (
        <CategoryList categories={categories} />
      )}
    </>
  );
}

// Lecture seule (clients et prestataires)
function CategoryList({ categories }: { categories: CategoryTree[] }) {
  if (categories.length === 0) {
    return <p className="text-sm text-zinc-500">Aucune catégorie pour le moment.</p>;
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {categories.map((category) => (
        <li
          key={category.id}
          className="rounded-2xl border border-brand-100 bg-white p-5 dark:border-brand-800/60 dark:bg-brand-900/30"
        >
          <h2 className="font-medium">{category.name}</h2>
          {category.children.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {category.children.map((child) => (
                <li
                  key={child.id}
                  className="rounded-full bg-brand-50 px-2.5 py-1 text-xs text-brand-800 dark:bg-brand-950/60 dark:text-brand-100"
                >
                  {child.name}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
