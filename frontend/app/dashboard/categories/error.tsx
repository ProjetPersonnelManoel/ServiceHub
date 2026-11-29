"use client"; // Les error boundaries doivent être des Client Components

import { useEffect } from "react";

// Affiché à la place de la page si le chargement échoue (ex. backend éteint)
export default function CategoriesError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
      <h1 className="text-lg font-semibold">Impossible de charger les catégories</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Le serveur ne répond pas pour le moment. Réessayez dans quelques instants.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        Réessayer
      </button>
    </div>
  );
}
