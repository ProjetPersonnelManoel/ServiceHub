"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { User } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { FormSuccess } from "@/components/FormSuccess";
import { SubmitButton } from "@/components/SubmitButton";

type Fields = Pick<User, "firstName" | "lastName" | "city">;

// Prénom, nom, ville. On n'envoie que ce qui a changé (PATCH /api/auth/me)
export function AccountForm({ user }: { user: User }) {
  const router = useRouter();
  const initial: Fields = { firstName: user.firstName, lastName: user.lastName, city: user.city };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>();
  const [message, setMessage] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [pending, startTransition] = useTransition();

  const changed = Object.fromEntries(
    Object.entries(values).filter(([key, value]) => value.trim() !== initial[key as keyof Fields]),
  );

  function update(field: keyof Fields, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setSuccess(undefined);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (Object.keys(changed).length === 0) {
      setSuccess("Aucune modification à enregistrer");
      return;
    }
    startTransition(async () => {
      setErrors(undefined);
      setMessage(undefined);
      try {
        await apiFetch("/auth/me", { method: "PATCH", body: JSON.stringify(changed) });
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
        if (err.status === 401) router.replace("/login?from=/dashboard/profile");
        else {
          setErrors(err.errors);
          setMessage(err.errors ? undefined : err.message);
        }
        return;
      }
      setSuccess("Vos informations ont été enregistrées");
      router.refresh(); // les pages rendues côté serveur affichent le nouveau nom
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormMessage message={message} />
      <FormSuccess message={success} />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Prénom"
          name="firstName"
          autoComplete="given-name"
          required
          maxLength={100}
          value={values.firstName}
          onChange={(e) => update("firstName", e.target.value)}
          errors={errors?.firstName}
        />
        <FormField
          label="Nom"
          name="lastName"
          autoComplete="family-name"
          required
          maxLength={100}
          value={values.lastName}
          onChange={(e) => update("lastName", e.target.value)}
          errors={errors?.lastName}
        />
      </div>
      <FormField
        label="Ville"
        name="city"
        autoComplete="address-level2"
        required
        maxLength={100}
        value={values.city}
        onChange={(e) => update("city", e.target.value)}
        errors={errors?.city}
      />
      <FormField label="Email" name="email" type="email" value={user.email} readOnly disabled />
      <p className="-mt-2 text-xs text-zinc-500">L&apos;email sert à vous connecter : il ne peut pas être modifié ici.</p>

      <SubmitButton pending={pending} pendingText="Enregistrement…">
        Enregistrer
      </SubmitButton>
    </form>
  );
}
