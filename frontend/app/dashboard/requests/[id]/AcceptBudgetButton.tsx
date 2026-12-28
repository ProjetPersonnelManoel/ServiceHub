"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { formatBudget } from "@/lib/requestFormat";
import { FormMessage } from "@/components/FormMessage";

// "Accepter le budget" (prestataire) : envoie en un clic une proposition au prix du budget du client.
// Même route que le formulaire (POST /requests/:id/proposals) : le client garde le choix final
export function AcceptBudgetButton({ requestId, budget }: { requestId: number; budget: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const amount = formatBudget(budget);

  function run() {
    if (!confirm(`Accepter le budget du client (${amount}) ? Une proposition à ce prix lui sera envoyée.`)) return;
    setError(undefined);
    startTransition(async () => {
      try {
        await apiFetch(`/requests/${requestId}/proposals`, {
          method: "POST",
          body: JSON.stringify({ price: budget, message: "J'accepte le budget indiqué dans votre demande." }),
        });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace(`/login?from=/dashboard/requests/${requestId}`);
        // 409 : déjà proposé, ou la demande vient d'être attribuée
        else setError(err.message);
        return;
      }
      // La proposition envoyée remplace le bouton et le formulaire
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="h-10 self-start rounded-lg bg-accent-400 px-5 text-sm font-semibold text-zinc-900 transition hover:bg-accent-300 disabled:opacity-60"
      >
        {pending ? "Envoi…" : `Accepter le budget de ${amount}`}
      </button>
      <FormMessage message={error} />
    </div>
  );
}
