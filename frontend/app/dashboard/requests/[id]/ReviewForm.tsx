"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { FormState } from "@/lib/types";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { TextareaField } from "@/components/TextareaField";

const LABELS = ["", "Très décevant", "Décevant", "Correct", "Bien", "Excellent"];

// Formulaire "Évaluer le prestataire" (client), dans le bloc Réservation d'un service terminé.
// Les étoiles sont de vrais boutons radio : utilisables au clavier (flèches) et lus par les lecteurs d'écran
export function ReviewForm({ bookingId, requestId, providerName }: { bookingId: number; requestId: number; providerName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const shown = hovered || rating; // survol à la souris, sinon la note choisie

  async function submit(_prev: FormState, formData: FormData): Promise<FormState> {
    const comment = String(formData.get("comment") ?? "");
    if (!rating) return { errors: { rating: ["Choisissez une note de 1 à 5 étoiles"] }, values: { comment } };

    try {
      await apiFetch(`/bookings/${bookingId}/review`, {
        method: "POST",
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      if (err.status === 401) {
        router.replace(`/login?from=/dashboard/requests/${requestId}`);
        return {};
      }
      // 409 : déjà évalué (autre onglet, double clic)
      return { message: err.message, errors: err.errors, values: { comment } };
    }
    // Relance le Server Component : l'évaluation enregistrée remplace le formulaire
    router.refresh();
    return {};
  }

  const [state, formAction, pending] = useActionState(submit, {});
  // L'erreur "choisissez une note" disparaît dès qu'une étoile est choisie
  const ratingError = rating ? undefined : state.errors?.rating?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />

      <fieldset aria-describedby={ratingError ? "rating-error" : undefined}>
        <legend className="text-sm font-medium">Votre note pour {providerName}</legend>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex" onMouseLeave={() => setHovered(0)}>
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} onMouseEnter={() => setHovered(star)} className="cursor-pointer p-0.5">
                <input
                  type="radio"
                  name="rating"
                  value={star}
                  checked={rating === star}
                  onChange={() => setRating(star)}
                  className="peer sr-only"
                />
                <span className="sr-only">
                  {star} {star === 1 ? "étoile" : "étoiles"} : {LABELS[star]}
                </span>
                <span
                  aria-hidden
                  className={`block text-3xl leading-none transition peer-focus-visible:rounded peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 ${
                    star <= shown ? "text-accent-400" : "text-zinc-300 dark:text-brand-800"
                  }`}
                >
                  ★
                </span>
              </label>
            ))}
          </div>
          <span className="text-sm text-zinc-600 dark:text-brand-100/70" aria-hidden>
            {LABELS[shown]}
          </span>
        </div>
        {ratingError && (
          <p id="rating-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
            {ratingError}
          </p>
        )}
      </fieldset>

      <TextareaField
        // Le formulaire se vide après l'envoi (React 19) : la clé remet le texte saisi en cas d'erreur
        key={state.values?.comment ?? ""}
        label="Commentaire (facultatif)"
        name="comment"
        maxLength={1000}
        placeholder="Ponctualité, qualité du travail, propreté…"
        defaultValue={state.values?.comment}
        errors={state.errors?.comment}
      />

      <SubmitButton pending={pending} pendingText="Publication…">
        Publier l&apos;évaluation
      </SubmitButton>
    </form>
  );
}
