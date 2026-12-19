"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { FormMessage } from "@/components/FormMessage";

type Action = "accept" | "reject" | "withdraw";

const CONFIG: Record<Action, { label: string; pending: string; confirm: string; style: string }> = {
  accept: {
    label: "Accepter",
    pending: "Acceptation…",
    confirm: "Accepter cette proposition ? Les autres propositions seront automatiquement refusées.",
    style:
      "bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-500 dark:text-brand-950 dark:hover:bg-brand-400",
  },
  reject: {
    label: "Refuser",
    pending: "Refus…",
    confirm: "Refuser cette proposition ?",
    style:
      "border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
  },
  withdraw: {
    label: "Retirer ma proposition",
    pending: "Retrait…",
    confirm: "Retirer votre proposition ? Vous pourrez en refaire une tant que la demande est ouverte.",
    style:
      "border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
  },
};

// Bouton d'action sur une proposition : accepter / refuser (client), retirer (prestataire).
// Après l'action, router.refresh() relance le Server Component de la page
export function ProposalActionButton({ proposalId, action }: { proposalId: number; action: Action }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const config = CONFIG[action];

  function run() {
    if (!confirm(config.confirm)) return;
    setError(undefined);
    startTransition(async () => {
      try {
        await apiFetch(`/proposals/${proposalId}/${action}`, { method: "POST" });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace("/login?from=/dashboard/requests");
        // 409 : déjà acceptée/refusée/retirée, ou un prestataire a déjà été choisi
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
        className={`h-9 rounded-lg px-3 text-sm font-medium transition disabled:opacity-60 ${config.style}`}
      >
        {pending ? config.pending : config.label}
      </button>
      <FormMessage message={error} />
    </div>
  );
}
