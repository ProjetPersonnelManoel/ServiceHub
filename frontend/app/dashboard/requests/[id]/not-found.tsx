import Link from "next/link";

// Affiché par notFound() : demande inexistante, ou que l'utilisateur n'a pas le droit de voir
export default function RequestNotFound() {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
      <h1 className="text-lg font-semibold">Demande introuvable</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Cette demande n&apos;existe pas ou n&apos;est plus disponible.
      </p>
      <Link href="/dashboard/requests" className="mt-4 inline-block text-sm font-medium underline">
        Retour aux demandes
      </Link>
    </div>
  );
}
