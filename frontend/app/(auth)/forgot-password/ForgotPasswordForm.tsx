"use client";

import { useActionState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import type { FormState } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { FormSuccess } from "@/components/FormSuccess";
import { SubmitButton } from "@/components/SubmitButton";

type State = FormState & { sent?: string };

export function ForgotPasswordForm() {
  async function request(_prev: State, formData: FormData): Promise<State> {
    const email = String(formData.get("email") ?? "");
    try {
      // Le serveur répond pareil que le compte existe ou non : on affiche simplement son message
      const { message } = await apiFetch<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      return { sent: message };
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      return { message: err.message, errors: err.errors, values: { email } };
    }
  }

  const [state, formAction, pending] = useActionState(request, {});

  if (state.sent) {
    return (
      <div className="flex flex-col gap-3">
        <FormSuccess message={state.sent} />
        <p className="text-sm text-zinc-600 dark:text-brand-100/70">
          Le lien est valable 30 minutes. Pensez à regarder dans vos courriers indésirables.
        </p>
      </div>
    );
  }

  return (
    <form key={state.values?.email} action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        errors={state.errors?.email}
      />
      <SubmitButton pending={pending} pendingText="Envoi…">
        Recevoir le lien
      </SubmitButton>
    </form>
  );
}
