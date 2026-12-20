"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { FormMessage } from "@/components/FormMessage";

// Annule la demande puis recharge la page (router.refresh relance le Server Component)
export function CancelRequestButton({ requestId }: { requestId: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function cancel() {
    if (!confirm("Annuler cette demande ? Les prestataires ne la verront plus et les propositions en attente seront refusées.")) return;
    setError(undefined);
    startTransition(async () => {
      try {
        await apiFetch(`/requests/${requestId}/cancel`, { method: "POST" });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace("/login?from=/dashboard/requests");
        // 409 : déjà annulée (ex. double clic, autre onglet)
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
        onClick={cancel}
        disabled={pending}
        className="h-10 rounded-lg border border-red-200 px-4 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
      >
        {pending ? "Annulation…" : "Annuler la demande"}
      </button>
      <FormMessage message={error} />
    </div>
  );
}
