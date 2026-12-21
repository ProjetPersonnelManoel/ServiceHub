import { formatDateTime, formatDays, formatPrice } from "@/lib/requestFormat";
import type { Booking, PublicUser, User } from "@/lib/types";
import { BookingStatusBadge } from "@/components/BookingStatusBadge";
import Link from "next/link";
import { Stars } from "@/components/Stars";
import { BookingActionButton } from "./BookingActionButton";
import { ReviewForm } from "./ReviewForm";

const fullName = (person: PublicUser) => `${person.firstName} ${person.lastName}`;

// Ce qui reste à faire, du point de vue de l'utilisateur connecté
function nextStep(booking: Booking, isClient: boolean, isProvider: boolean): string {
  const provider = booking.provider.firstName;
  const client = booking.client.firstName;
  switch (booking.status) {
    case "CONFIRMEE":
      if (isProvider) return "Démarrez le service quand vous commencez le travail.";
      if (isClient) return `${provider} démarrera le service quand il commencera le travail.`;
      return "En attente du démarrage par le prestataire.";
    case "EN_COURS":
      if (isClient) return "Quand le travail est fini, confirmez-le ici.";
      if (isProvider) return `${client} confirmera la fin du service une fois le travail fini.`;
      return "En attente de la confirmation du client.";
    case "TERMINEE":
      if (isClient && !booking.review) return `Le service est terminé. Comment s'est passé le travail de ${provider} ?`;
      return "Le service est terminé.";
    case "ANNULEE":
      return "La réservation a été annulée.";
  }
}

// Bloc "Réservation" du détail d'une demande, visible par le client, le prestataire choisi et l'admin
// (le backend renvoie 404 aux autres : booking est alors null et le bloc n'est pas affiché)
export function BookingSection({ booking, user }: { booking: Booking; user: User }) {
  const isClient = booking.client.id === user.id;
  const isProvider = booking.provider.id === user.id;
  const from = `/dashboard/requests/${booking.request.id}`;

  const canStart = isProvider && booking.status === "CONFIRMEE";
  const canComplete = isClient && booking.status === "EN_COURS";
  const canCancel = (isClient || isProvider) && booking.status === "CONFIRMEE";
  const canReview = isClient && booking.status === "TERMINEE" && !booking.review;

  return (
    <section className="mt-6 rounded-2xl border-2 border-brand-200 bg-white p-6 dark:border-brand-700/60 dark:bg-brand-900/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-medium">Réservation</h2>
        <BookingStatusBadge status={booking.status} />
      </div>
      <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">{nextStep(booking, isClient, isProvider)}</p>

      <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!isProvider && (
          <div>
            <dt className="text-sm text-zinc-500">Prestataire</dt>
            <dd className="mt-0.5 font-medium">
              <Link href={`/dashboard/providers/${booking.provider.id}`} className="underline-offset-2 hover:underline">
                {fullName(booking.provider)}
              </Link>
              , {booking.provider.city}
            </dd>
          </div>
        )}
        {!isClient && <Info label="Client" value={`${fullName(booking.client)}, ${booking.client.city}`} />}
        <div>
          <dt className="text-sm text-zinc-500">Prix convenu</dt>
          <dd className="mt-0.5 font-semibold text-accent-700 dark:text-accent-300">
            {formatPrice(booking.proposal.price)}
            <span className="ml-2 text-sm font-normal text-zinc-500">{formatDays(booking.proposal.estimatedDays)}</span>
          </dd>
        </div>
        {booking.startedAt && <Info label="Démarré le" value={formatDateTime(booking.startedAt)} />}
        {booking.completedAt && <Info label="Terminé le" value={formatDateTime(booking.completedAt)} />}
      </dl>

      {booking.review && (
        <div className="mt-6 border-t border-brand-100 pt-5 dark:border-brand-800/60">
          <h3 className="text-sm font-medium">{isClient ? "Votre évaluation" : "Évaluation du client"}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars rating={booking.review.rating} size="text-xl" />
            <span className="text-xs text-zinc-500">le {formatDateTime(booking.review.createdAt)}</span>
          </div>
          {booking.review.comment && <p className="mt-2 text-sm whitespace-pre-line">{booking.review.comment}</p>}
        </div>
      )}

      {canReview && (
        <div className="mt-6 border-t border-brand-100 pt-5 dark:border-brand-800/60">
          <ReviewForm
            bookingId={booking.id}
            requestId={booking.request.id}
            providerName={booking.provider.firstName}
          />
        </div>
      )}

      {(canStart || canComplete || canCancel) && (
        <div className="mt-6 flex flex-wrap items-start gap-3 border-t border-brand-100 pt-5 dark:border-brand-800/60">
          {canStart && <BookingActionButton bookingId={booking.id} action="start" from={from} />}
          {canComplete && <BookingActionButton bookingId={booking.id} action="complete" from={from} />}
          {canCancel && <BookingActionButton bookingId={booking.id} action="cancel" from={from} />}
        </div>
      )}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
