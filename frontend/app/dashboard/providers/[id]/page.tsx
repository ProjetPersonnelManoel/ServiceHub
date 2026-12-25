import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getProvider, getProviderReviews } from "@/lib/providers";
import {
  formatDateTime,
  formatExperience,
  formatHourlyRate,
  formatMonth,
  formatRating,
  formatReviewCount,
} from "@/lib/requestFormat";
import { Stars } from "@/components/Stars";

export const metadata: Metadata = { title: "Fiche du prestataire" };

const CARD =
  "rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30";

// Fiche publique d'un prestataire : sa présentation, ses services, puis les évaluations de ses clients
export default async function ProviderPage({ params }: PageProps<"/dashboard/providers/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=/dashboard/providers/${id}`);

  const [data, reviewsData] = await Promise.all([getProvider(Number(id)), getProviderReviews(Number(id))]);
  if (!data || !reviewsData) notFound();
  const { provider, profile, rating } = data;
  const { reviews } = reviewsData;
  const isMe = provider.id === user.id;
  const isEmpty = !profile.bio && profile.categories.length === 0 && profile.hourlyRate === null;

  // Expérience, tarif, disponibilités : seulement ce que le prestataire a renseigné
  const facts = [
    profile.experienceYears !== null && { label: "Expérience", value: formatExperience(profile.experienceYears) },
    profile.hourlyRate !== null && { label: "Tarif horaire", value: formatHourlyRate(profile.hourlyRate), accent: true },
    profile.availability && { label: "Disponibilités", value: profile.availability },
  ].filter((fact) => !!fact);

  return (
    <>
      <div className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-zinc-500">{isMe ? "Votre fiche prestataire" : "Prestataire"}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              {provider.firstName} {provider.lastName}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-brand-100/70">
              {provider.city}, membre depuis {formatMonth(provider.memberSince)}
            </p>
          </div>

          {/* Note moyenne */}
          {rating.average === null ? (
            <p className="text-sm text-zinc-500">Aucun avis</p>
          ) : (
            <div className="flex items-center gap-3">
              <span className="font-display text-4xl font-bold text-accent-700 dark:text-accent-300">
                {formatRating(rating.average)}
              </span>
              <div>
                <Stars rating={rating.average} size="text-xl" />
                <p className="text-sm text-zinc-500">{formatReviewCount(rating.count)}</p>
              </div>
            </div>
          )}
        </div>

        {profile.bio && <p className="mt-5 whitespace-pre-line">{profile.bio}</p>}

        {facts.length > 0 && (
          <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-brand-100 pt-5 sm:grid-cols-3 dark:border-brand-800/60">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-sm text-zinc-500">{fact.label}</dt>
                <dd className={`mt-0.5 font-medium ${fact.accent ? "text-accent-700 dark:text-accent-300" : ""}`}>
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {profile.categories.length > 0 && (
          <div className="mt-5">
            <h2 className="text-sm text-zinc-500">Services proposés</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {profile.categories.map((category) => (
                <li
                  key={category.id}
                  className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800 ring-1 ring-brand-200 ring-inset dark:bg-brand-900/60 dark:text-brand-100 dark:ring-brand-700/60"
                >
                  {category.parentName ? `${category.parentName} › ` : ""}
                  {category.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        {isEmpty && (
          <p className="mt-5 text-sm text-zinc-600 dark:text-brand-100/70">
            {isMe ? (
              <>
                Votre fiche est vide.{" "}
                <Link href="/dashboard/profile" className="font-medium underline underline-offset-2">
                  Compléter ma fiche
                </Link>
              </>
            ) : (
              "Ce prestataire n'a pas encore complété sa fiche."
            )}
          </p>
        )}
      </div>

      <section className="mt-6">
        <h2 className="mb-3 font-medium">Évaluations des clients</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-brand-100/70">
            {isMe ? "Vous n'avez pas encore reçu d'évaluation." : "Ce prestataire n'a pas encore reçu d'évaluation."}
          </p>
        ) : (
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
        )}
      </section>

      <Link href="/dashboard/requests" className="mt-6 inline-block text-sm font-medium underline underline-offset-2">
        Retour aux demandes
      </Link>
    </>
  );
}
