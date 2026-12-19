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
    <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
      <h1 className="text-lg font-semibold">Impossible de charger les catégories</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
        Le serveur ne répond pas pour le moment. Réessayez dans quelques instants.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 h-10 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700 dark:bg-brand-500 dark:text-brand-950 dark:hover:bg-brand-400"
      >
        Réessayer
      </button>
    </div>
  );
}
