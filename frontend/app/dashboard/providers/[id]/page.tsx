import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getProviderReviews } from "@/lib/providers";
import { formatDateTime, formatRating, formatReviewCount } from "@/lib/requestFormat";
import { Stars } from "@/components/Stars";

export const metadata: Metadata = { title: "Évaluations du prestataire" };

const CARD =
  "rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30";

// Fiche d'un prestataire : note moyenne et évaluations laissées par ses clients
export default async function ProviderPage({ params }: PageProps<"/dashboard/providers/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=/dashboard/providers/${id}`);

  const data = await getProviderReviews(Number(id));
  if (!data) notFound();
  const { provider, summary, reviews } = data;
  const isMe = provider.id === user.id;

  return (
    <>
      <div className={CARD}>
        <p className="text-sm text-zinc-500">{isMe ? "Votre fiche prestataire" : "Prestataire"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {provider.firstName} {provider.lastName}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-brand-100/70">{provider.city}</p>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {summary.average === null ? (
            <p className="text-sm text-zinc-600 dark:text-brand-100/70">
              {isMe ? "Vous n'avez pas encore reçu d'évaluation." : "Ce prestataire n'a pas encore reçu d'évaluation."}
            </p>
          ) : (
            <>
              <span className="font-display text-4xl font-bold text-accent-700 dark:text-accent-300">
                {formatRating(summary.average)}
              </span>
              <div>
                <Stars rating={summary.average} size="text-xl" />
                <p className="text-sm text-zinc-500">{formatReviewCount(summary.count)}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {reviews.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-medium">Évaluations des clients</h2>
          <ul className="flex flex-col gap-3">
            {reviews.map((review) => (
              <li key={review.id} className={CARD}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars rating={review.rating} />
                  <span className="text-xs text-zinc-500">{formatDateTime(review.createdAt)}</span>
                </div>
                {review.comment && <p className="mt-3 text-sm whitespace-pre-line">{review.comment}</p>}
                <p className="mt-3 text-xs text-zinc-500">
                  {review.client.firstName} {review.client.lastName}, pour « {review.request.title} »
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/dashboard/requests" className="mt-6 inline-block text-sm font-medium underline underline-offset-2">
        Retour aux demandes
      </Link>
    </>
  );
}
