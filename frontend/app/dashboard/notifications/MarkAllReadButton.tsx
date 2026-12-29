"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { FormMessage } from "@/components/FormMessage";

export function MarkAllReadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function run() {
    setError(undefined);
    startTransition(async () => {
      try {
        await apiFetch("/notifications/read-all", { method: "POST" });
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Une erreur est survenue");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="h-9 rounded-lg border border-brand-200 px-3 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:opacity-60 dark:border-brand-700/60 dark:text-brand-300 dark:hover:bg-brand-900/60"
      >
        {pending ? "…" : "Tout marquer comme lu"}
      </button>
      <FormMessage message={error} />
    </div>
  );
}
