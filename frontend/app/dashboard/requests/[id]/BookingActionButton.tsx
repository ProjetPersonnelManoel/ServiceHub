"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { FormMessage } from "@/components/FormMessage";

type Action = "start" | "complete" | "cancel";

const PRIMARY =
  "bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-500 dark:text-brand-950 dark:hover:bg-brand-400";

const CONFIG: Record<Action, { label: string; pending: string; confirm: string; style: string }> = {
  start: {
    label: "Démarrer le service",
    pending: "Démarrage…",
    confirm: "Démarrer le service ? La réservation ne pourra plus être annulée.",
    style: PRIMARY,
  },
  complete: {
    label: "Confirmer la fin du service",
    pending: "Confirmation…",
    confirm: "Confirmer que le service est terminé ?",
    style: PRIMARY,
  },
  cancel: {
    label: "Annuler la réservation",
    pending: "Annulation…",
    confirm: "Annuler la réservation ? La demande sera annulée elle aussi.",
    style:
      "border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
  },
};

// Bouton d'action sur une réservation : démarrer (prestataire), terminer (client), annuler (les deux).
// Après l'action, router.refresh() relance le Server Component de la page
export function BookingActionButton({
  bookingId,
  action,
  from,
}: {
  bookingId: number;
  action: Action;
  from: string; // page où revenir après une reconnexion
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const config = CONFIG[action];

  function run() {
    if (!confirm(config.confirm)) return;
    setError(undefined);
    startTransition(async () => {
      try {
        await apiFetch(`/bookings/${bookingId}/${action}`, { method: "POST" });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace(`/login?from=${from}`);
        // 409 : déjà démarrée / terminée / annulée (double clic, autre onglet, l'autre partie a agi)
        else setError(err.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className={`h-10 rounded-lg px-4 text-sm font-medium transition disabled:opacity-60 ${config.style}`}
      >
        {pending ? config.pending : config.label}
      </button>
      <FormMessage message={error} />
    </div>
  );
}
