import Link from "next/link";

export default function ProviderNotFound() {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
      <h1 className="text-lg font-semibold">Prestataire introuvable</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
        Ce lien ne correspond à aucun prestataire.
      </p>
      <Link href="/dashboard/requests" className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
        Retour aux demandes
      </Link>
    </div>
  );
}
