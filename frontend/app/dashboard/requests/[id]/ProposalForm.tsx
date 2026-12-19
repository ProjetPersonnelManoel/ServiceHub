"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { FormState, Proposal } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { TextareaField } from "@/components/TextareaField";

interface ProposalFormProps {
  requestId: number;
  // Proposition retirée : ses valeurs préremplissent le formulaire
  previous?: Proposal;
}

// Formulaire "Faire une proposition" (prestataire), affiché sur le détail d'une demande ouverte
export function ProposalForm({ requestId, previous }: ProposalFormProps) {
  const router = useRouter();
  const initial = {
    price: previous ? String(previous.price) : "",
    estimatedDays: previous?.estimatedDays != null ? String(previous.estimatedDays) : "",
    message: previous?.message ?? "",
  };

  async function submit(_prev: FormState, formData: FormData): Promise<FormState> {
    const values = {
      price: String(formData.get("price") ?? ""),
      estimatedDays: String(formData.get("estimatedDays") ?? ""),
      message: String(formData.get("message") ?? ""),
    };
    // Champs vides : absents (le backend applique ses règles, ex. "Prix requis")
    const body = {
      price: values.price.trim() ? Number(values.price) : undefined,
      estimatedDays: values.estimatedDays.trim() ? Number(values.estimatedDays) : undefined,
      message: values.message.trim() || undefined,
    };

    try {
      await apiFetch<{ proposal: Proposal }>(`/requests/${requestId}/proposals`, {
        method: "POST",
        body: JSON.stringify(body),
      });
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      if (err.status === 401) {
        router.replace(`/login?from=/dashboard/requests/${requestId}`);
        return {};
      }
      // 409 : déjà proposé, ou la demande vient d'être attribuée
      return { message: err.message, errors: err.errors, values };
    }

    // Relance le Server Component : la proposition envoyée remplace le formulaire
    router.refresh();
    return {};
  }

  const [state, formAction, pending] = useActionState(submit, {});
  const v = state.values ?? initial;

  return (
    <form key={JSON.stringify(v)} action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Prix proposé ($)"
          name="price"
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          required
          placeholder="Ex. 120"
          defaultValue={v.price}
          errors={state.errors?.price}
        />
        <FormField
          label="Délai estimé en jours (facultatif)"
          name="estimatedDays"
          type="number"
          min="1"
          max="365"
          step="1"
          placeholder="Ex. 2"
          defaultValue={v.estimatedDays}
          errors={state.errors?.estimatedDays}
        />
      </div>
      <TextareaField
        label="Message au client (facultatif)"
        name="message"
        maxLength={2000}
        rows={4}
        placeholder="Présentez-vous, précisez ce qui est inclus, vos disponibilités…"
        defaultValue={v.message}
        errors={state.errors?.message}
      />

      <div>
        <SubmitButton pending={pending} pendingText="Envoi…">
          <span className="px-5">Envoyer ma proposition</span>
        </SubmitButton>
      </div>
    </form>
  );
}
