"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { CategoryTree, ProviderPublicProfile } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { FormSuccess } from "@/components/FormSuccess";
import { SubmitButton } from "@/components/SubmitButton";
import { TextareaField } from "@/components/TextareaField";

type Profile = ProviderPublicProfile["profile"];

// Fiche publique du prestataire. Toute la fiche est envoyée à chaque fois (PUT) :
// un champ vidé est effacé, et les catégories cochées remplacent les anciennes
export function ProviderProfileForm({ profile, categories }: { profile: Profile; categories: CategoryTree[] }) {
  const router = useRouter();
  const [bio, setBio] = useState(profile.bio ?? "");
  const [experienceYears, setExperienceYears] = useState(profile.experienceYears?.toString() ?? "");
  const [availability, setAvailability] = useState(profile.availability ?? "");
  const [hourlyRate, setHourlyRate] = useState(profile.hourlyRate?.toString() ?? "");
  const [selected, setSelected] = useState(() => new Set(profile.categories.map((c) => c.id)));
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>();
  const [message, setMessage] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [pending, startTransition] = useTransition();

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSuccess(undefined);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Champ vide → null ; "12" → 12. Un texte non numérique devient NaN : le backend le refusera
    const toNumber = (value: string) => (value.trim() === "" ? null : Number(value.replace(",", ".")));
    const body = {
      bio,
      availability,
      experienceYears: toNumber(experienceYears),
      hourlyRate: toNumber(hourlyRate),
      categoryIds: [...selected],
    };
    startTransition(async () => {
      setErrors(undefined);
      setMessage(undefined);
      setSuccess(undefined);
      try {
        await apiFetch("/providers/me/profile", { method: "PUT", body: JSON.stringify(body) });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace("/login?from=/dashboard/profile");
        else {
          setErrors(err.errors);
          setMessage(err.errors ? undefined : err.message);
        }
        return;
      }
      setSuccess("Votre fiche a été enregistrée");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormMessage message={message} />

      <TextareaField
        label="Présentation"
        name="bio"
        maxLength={2000}
        placeholder="Votre métier, votre expérience, votre façon de travailler…"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        errors={errors?.bio}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Années d'expérience"
          name="experienceYears"
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          value={experienceYears}
          onChange={(e) => setExperienceYears(e.target.value)}
          errors={errors?.experienceYears}
        />
        <FormField
          label="Tarif horaire ($)"
          name="hourlyRate"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          placeholder="ex. 60"
          value={hourlyRate}
          onChange={(e) => setHourlyRate(e.target.value)}
          errors={errors?.hourlyRate}
        />
      </div>

      <FormField
        label="Disponibilités"
        name="availability"
        maxLength={255}
        placeholder="ex. Soirs et fins de semaine"
        value={availability}
        onChange={(e) => setAvailability(e.target.value)}
        errors={errors?.availability}
      />

      <fieldset>
        <legend className="text-sm font-medium">Services proposés</legend>
        <p className="mt-0.5 text-xs text-zinc-500">
          {selected.size === 0 ? "Cochez les services que vous réalisez." : `${selected.size} sélectionné(s)`}
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {categories
            .filter((parent) => parent.children.length > 0)
            .map((parent) => (
              <div key={parent.id}>
                <p className="text-xs font-medium text-zinc-500">{parent.name}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {parent.children.map((child) => {
                    const checked = selected.has(child.id);
                    return (
                      <label
                        key={child.id}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-sm transition has-focus-visible:ring-2 has-focus-visible:ring-brand-600 ${
                          checked
                            ? "border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500 dark:text-brand-950"
                            : "border-brand-200 hover:border-brand-400 dark:border-brand-700/60"
                        }`}
                      >
                        <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(child.id)} />
                        {child.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
        {errors?.categoryIds && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{errors.categoryIds[0]}</p>}
      </fieldset>

      <FormSuccess message={success} />
      <SubmitButton pending={pending} pendingText="Enregistrement…">
        Enregistrer ma fiche
      </SubmitButton>
    </form>
  );
}
