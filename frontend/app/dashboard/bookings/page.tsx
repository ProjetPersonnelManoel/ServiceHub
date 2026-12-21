import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getAllBookings, getMyBookings } from "@/lib/bookings";
import {
  BOOKING_STATUS_LABELS,
  BOOKING_STATUSES,
  formatDateTime,
  formatDay,
  formatPrice,
} from "@/lib/requestFormat";
import type { Booking, BookingStatus, Role } from "@/lib/types";
import { BookingStatusBadge } from "@/components/BookingStatusBadge";
import { Stars } from "@/components/Stars";

export const metadata: Metadata = { title: "Réservations" };

const INTRO: Record<Role, { title: string; text: string; empty: string; link?: { href: string; label: string } }> = {
  CLIENT: {
    title: "Mes réservations",
    text: "Les prestataires que vous avez choisis et l'avancement de leur travail.",
    empty: "Une réservation est créée quand vous acceptez la proposition d'un prestataire.",
    link: { href: "/dashboard/requests", label: "Voir mes demandes" },
  },
  PRESTATAIRE: {
    title: "Mes réservations",
    text: "Les services pour lesquels un client vous a choisi.",
    empty: "Une réservation est créée quand un client accepte votre proposition.",
    link: { href: "/dashboard/proposals", label: "Voir mes propositions" },
  },
  ADMIN: {
    title: "Réservations",
    text: "Toutes les réservations de la plateforme.",
    empty: "Une réservation est créée quand un client accepte une proposition.",
  },
};

// Client et prestataire : leurs réservations. Admin : toutes. Filtrables par statut (?status=EN_COURS)
export default async function MyBookingsPage({ searchParams }: PageProps<"/dashboard/bookings">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/bookings");

  // Un statut inconnu dans l'URL est ignoré (on affiche tout)
  const { status: raw } = await searchParams;
  const status = BOOKING_STATUSES.find((s) => s === raw);
  const viewer = user.role;
  const bookings = viewer === "ADMIN" ? await getAllBookings(status) : await getMyBookings(status);
  const intro = INTRO[viewer];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{intro.title}</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        {intro.text}
        {viewer === "PRESTATAIRE" && (
          <>
            {" "}
            <Link href={`/dashboard/providers/${user.id}`} className="font-medium underline underline-offset-2">
              Voir mes évaluations
            </Link>
          </>
        )}
      </p>

      <StatusFilter current={status} />

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-200 p-8 text-center dark:border-brand-700/60">
          <p className="font-medium">
            {status
              ? `Aucune réservation « ${BOOKING_STATUS_LABELS[status].toLowerCase()} ».`
              : "Vous n'avez encore aucune réservation."}
          </p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-brand-100/70">{intro.empty}</p>
          {intro.link && (
            <Link href={intro.link.href} className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
              {intro.link.label}
            </Link>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} viewer={viewer} />
          ))}
        </ul>
      )}
    </>
  );
}

// Filtres en liens (?status=…) : fonctionnent sans JavaScript et se partagent par l'URL
function StatusFilter({ current }: { current?: BookingStatus }) {
  const options: { label: string; status?: BookingStatus }[] = [
    { label: "Toutes" },
    ...BOOKING_STATUSES.map((status) => ({ label: BOOKING_STATUS_LABELS[status], status })),
  ];
  return (
    <nav aria-label="Filtrer par statut" className="mb-5 flex flex-wrap gap-2">
      {options.map(({ label, status }) => {
        const active = status === current;
        return (
          <Link
            key={label}
            href={status ? `/dashboard/bookings?status=${status}` : "/dashboard/bookings"}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm transition ${
              active
                ? "bg-brand-600 font-medium text-white dark:bg-brand-500 dark:text-brand-950"
                : "border border-brand-200 hover:bg-white dark:border-brand-700/60 dark:hover:bg-brand-900/40"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function BookingCard({ booking, viewer }: { booking: Booking; viewer: Role }) {
  // Client : on montre le prestataire. Prestataire : le client. Admin : les deux
  const { client, provider } = booking;
  return (
    <li>
      <Link
        href={`/dashboard/requests/${booking.request.id}`}
        className="block rounded-2xl border border-brand-100 bg-white p-5 transition hover:border-brand-400 dark:border-brand-800/60 dark:bg-brand-900/30 dark:hover:border-brand-600"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-medium">{booking.request.title}</h2>
          <div className="flex shrink-0 items-center gap-2">
            {/* Service terminé : la note donnée, ou un rappel au client qu'il peut évaluer */}
            {booking.review ? (
              <Stars rating={booking.review.rating} size="text-sm" />
            ) : (
              booking.status === "TERMINEE" &&
              viewer === "CLIENT" && (
                <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700 dark:bg-accent-700/20 dark:text-accent-300">
                  À évaluer
                </span>
              )
            )}
            <BookingStatusBadge status={booking.status} />
          </div>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-zinc-600 dark:text-brand-100/70">
          <span className="font-semibold text-accent-700 dark:text-accent-300">
            {formatPrice(booking.proposal.price)}
          </span>
          {viewer !== "CLIENT" && (
            <span>
              Client : {client.firstName} {client.lastName}
            </span>
          )}
          {viewer !== "PRESTATAIRE" && (
            <span>
              Prestataire : {provider.firstName} {provider.lastName}
            </span>
          )}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          {booking.request.location && <span>{booking.request.location}</span>}
          {booking.request.desiredDate && <span>Souhaitée le {formatDay(booking.request.desiredDate)}</span>}
          {booking.startedAt && <span>Démarré le {formatDateTime(booking.startedAt)}</span>}
          {booking.completedAt && <span>Terminé le {formatDateTime(booking.completedAt)}</span>}
        </p>
      </Link>
    </li>
  );
}
