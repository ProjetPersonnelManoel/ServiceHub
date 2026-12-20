import { backendFetch } from "./session";
import type { Booking, BookingStatus } from "./types";

// Lecture des réservations depuis les Server Components (cookie transmis par backendFetch).
// Les actions (démarrer, terminer, annuler) se font depuis le navigateur avec apiFetch.

// "Mes réservations" : celles où l'utilisateur est le client ou le prestataire
export function getMyBookings(status?: BookingStatus): Promise<Booking[]> {
  return listBookings("/bookings/mine", status);
}

// Toutes les réservations (admin uniquement)
export function getAllBookings(status?: BookingStatus): Promise<Booking[]> {
  return listBookings("/bookings", status);
}

async function listBookings(path: string, status?: BookingStatus): Promise<Booking[]> {
  const res = await backendFetch(`${path}${status ? `?status=${status}` : ""}`);
  if (!res.ok) throw new Error("Impossible de charger les réservations");
  const { bookings } = (await res.json()) as { bookings: Booking[] };
  return bookings;
}

// Réservation d'une demande. null : pas encore de réservation, ou l'utilisateur n'y a pas accès
export async function getRequestBooking(requestId: number): Promise<Booking | null> {
  const res = await backendFetch(`/requests/${requestId}/booking`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Impossible de charger la réservation");
  const { booking } = (await res.json()) as { booking: Booking };
  return booking;
}
