"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { PRIORITIES, PRIORITY_LABELS } from "@/lib/requestFormat";
import type { CategoryTree, FormState, ServiceRequest } from "@/lib/types";
import { CategorySelect } from "@/components/CategorySelect";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { SelectField } from "@/components/SelectField";
import { SubmitButton } from "@/components/SubmitButton";
import { TextareaField } from "@/components/TextareaField";

const FIELDS = ["categoryId", "title", "description", "location", "budget", "priority", "desiredDate"] as const;
type Field = (typeof FIELDS)[number];

// Valeurs d'une demande existante, au format des champs du formulaire (texte)
function toFormValues(request?: ServiceRequest): Record<Field, string> {
  return {
    categoryId: request ? String(request.categoryId) : "",
    title: request?.title ?? "",
    description: request?.description ?? "",
    location: request?.location ?? "",
    budget: request?.budget != null ? String(request.budget) : "",
    priority: request?.priority ?? "NORMALE",
    desiredDate: request?.desiredDate ?? "",
  };
}

// Texte du formulaire → valeur attendue par l'API.
// Champ facultatif vide : absent à la création, null en modification (efface la valeur)
function toApiValue(field: Field, text: string, isEdit: boolean) {
  const value = text.trim();
  if (field === "categoryId") return value ? Number(value) : undefined;
  if (field === "budget") return value ? Number(value) : isEdit ? null : undefined;
  if (field === "location" || field === "desiredDate") return value || (isEdit ? null : undefined);
  return text; // title, description, priority : le backend nettoie (trim)
}

interface RequestFormProps {
  categories: CategoryTree[];
  // Absente : création. Présente : modification
  request?: ServiceRequest;
}

// Formulaire partagé par la création (POST) et la modification (PATCH) d'une demande
export function RequestForm({ categories, request }: RequestFormProps) {
  const router = useRouter();
  const isEdit = !!request;
  const initial = toFormValues(request);

  async function submit(_prev: FormState, formData: FormData): Promise<FormState> {
    const values = Object.fromEntries(
      FIELDS.map((f) => [f, String(formData.get(f) ?? "")]),
    ) as Record<Field, string>;

    // En modification, on n'envoie que les champs changés : une date souhaitée déjà passée
    // mais non modifiée ne bloque pas l'enregistrement du reste
    const changed = FIELDS.filter((f) => !isEdit || values[f].trim() !== initial[f].trim());
    if (isEdit && changed.length === 0) {
      return { message: "Aucune modification à enregistrer", values };
    }
    const body = Object.fromEntries(changed.map((f) => [f, toApiValue(f, values[f], isEdit)]));

    let saved: ServiceRequest;
    try {
      const res = await apiFetch<{ request: ServiceRequest }>(
        isEdit ? `/requests/${request.id}` : "/requests",
        { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(body) },
      );
      saved = res.request;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      if (err.status === 401) {
        router.replace("/login?from=/dashboard/requests");
        return {};
      }
      // 400 avec errors : sous les champs. Sinon (catégorie principale, 409…) : message global
      return { message: err.message, errors: err.errors, values };
    }

    router.push(`/dashboard/requests/${saved.id}`);
    router.refresh();
    return {};
  }

  const [state, formAction, pending] = useActionState(submit, {});
  const v = state.values ?? initial;

  return (
    // key : remonte le formulaire pour réappliquer les defaultValue après une erreur
    <form key={JSON.stringify(v)} action={formAction} className="flex flex-col gap-5" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />

      <CategorySelect
        categories={categories}
        required
        defaultValue={v.categoryId}
        errors={state.errors?.categoryId}
      />
      <FormField
        label="Titre"
        name="title"
        required
        maxLength={150}
        placeholder="Ex. Fuite sous l'évier de la cuisine"
        defaultValue={v.title}
        errors={state.errors?.title}
      />
      <TextareaField
        label="Description"
        name="description"
        required
        maxLength={5000}
        rows={6}
        placeholder="Décrivez votre besoin : ce qui se passe, depuis quand, ce que vous attendez…"
        defaultValue={v.description}
        errors={state.errors?.description}
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          label="Lieu (facultatif)"
          name="location"
          maxLength={255}
          placeholder="Ex. Rimouski"
          defaultValue={v.location}
          errors={state.errors?.location}
        />
        <FormField
          label="Budget en $ (facultatif)"
          name="budget"
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          placeholder="Ex. 150"
          defaultValue={v.budget}
          errors={state.errors?.budget}
        />
        <SelectField
          label="Priorité"
          name="priority"
          defaultValue={v.priority}
          errors={state.errors?.priority}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </SelectField>
        <FormField
          label="Date souhaitée (facultatif)"
          name="desiredDate"
          type="date"
          defaultValue={v.desiredDate}
          errors={state.errors?.desiredDate}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending} pendingText={isEdit ? "Enregistrement…" : "Publication…"}>
          <span className="px-5">{isEdit ? "Enregistrer les modifications" : "Publier la demande"}</span>
        </SubmitButton>
        <button
          type="button"
          onClick={() => router.back()}
          disabled={pending}
          className="h-11 rounded-lg border border-brand-200 px-4 text-sm font-medium transition hover:bg-brand-50 disabled:opacity-60 dark:border-brand-700/60 dark:hover:bg-brand-900/40"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
