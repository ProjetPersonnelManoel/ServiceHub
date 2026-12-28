"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { FormState } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

type State = FormState & { expired?: boolean };

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();

  async function reset(_prev: State, formData: FormData): Promise<State> {
    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    // Vérifié ici seulement : le serveur ne reçoit qu'un mot de passe
    if (password !== confirm) {
      return { errors: { confirm: ["Les deux mots de passe ne correspondent pas"] } };
    }

    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      // 400 sans erreur de champ : lien expiré ou déjà utilisé
      return { message: err.message, errors: err.errors, expired: err.status === 400 && !err.errors };
    }
    router.replace("/login?reset=1");
    return {};
  }

  const [state, formAction, pending] = useActionState(reset, {});

  if (state.expired) {
    return (
      <div className="flex flex-col gap-3">
        <FormMessage message={state.message} />
        <Link
          href="/forgot-password"
          className="text-center text-sm font-medium text-brand-700 underline dark:text-brand-300"
        >
          Recevoir un nouveau lien
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />
      <FormField
        label="Nouveau mot de passe (8 caractères minimum)"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        errors={state.errors?.password}
      />
      <FormField
        label="Confirmer le mot de passe"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        errors={state.errors?.confirm}
      />
      <SubmitButton pending={pending} pendingText="Enregistrement…">
        Enregistrer le mot de passe
      </SubmitButton>
    </form>
  );
}
