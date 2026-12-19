import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import { RequestForm } from "../RequestForm";

export const metadata: Metadata = { title: "Nouvelle demande" };

export default async function NewRequestPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/requests/new");

  // Le backend refuse aussi (403) : ceci évite seulement d'afficher un formulaire inutile
  if (user.role !== "CLIENT") {
    return (
      <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <h1 className="text-lg font-semibold">Réservé aux clients</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">
          Seuls les comptes clients peuvent publier une demande de service.
        </p>
        <Link href="/dashboard/requests" className="mt-4 inline-block text-sm font-medium underline">
          Voir les demandes ouvertes
        </Link>
      </div>
    );
  }

  const categories = await getCategoryTree();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Nouvelle demande</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Décrivez votre besoin : les prestataires de la catégorie pourront vous faire une proposition.
      </p>
      <section className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <RequestForm categories={categories} />
      </section>
    </>
  );
}
