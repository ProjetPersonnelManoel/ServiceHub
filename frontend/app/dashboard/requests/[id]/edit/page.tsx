import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import { getRequest } from "@/lib/requests";
import { RequestForm } from "../../RequestForm";

export const metadata: Metadata = { title: "Modifier la demande" };

export default async function EditRequestPage({
  params,
}: PageProps<"/dashboard/requests/[id]/edit">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=/dashboard/requests/${id}/edit`);

  const request = await getRequest(Number(id));
  if (!request) notFound();

  // Seul l'auteur modifie, et seulement tant que la demande est ouverte (le backend le vérifie aussi)
  if (request.clientId !== user.id || request.status !== "OUVERTE") {
    redirect(`/dashboard/requests/${request.id}`);
  }

  const categories = await getCategoryTree();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Modifier la demande</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Laissez un champ facultatif vide pour l&apos;effacer.
      </p>
      <section className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <RequestForm categories={categories} request={request} />
      </section>
    </>
  );
}
