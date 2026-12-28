import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Mot de passe oublié</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Indiquez l&apos;email de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe.
      </p>
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-brand-100/70">
        <Link href="/login" className="font-medium text-brand-700 underline dark:text-brand-300">
          Retour à la connexion
        </Link>
      </p>
    </>
  );
}
