import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

// Page ouverte depuis le lien reçu par email : /reset-password?token=...
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Nouveau mot de passe</h1>
      {typeof token === "string" && token ? (
        <>
          <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
            Choisissez un nouveau mot de passe. Vous serez déconnecté de vos autres appareils.
          </p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <p className="mt-2 text-sm text-zinc-600 dark:text-brand-100/70">
          Ce lien est incomplet. Ouvrez le lien reçu par email, ou{" "}
          <Link href="/forgot-password" className="font-medium text-brand-700 underline dark:text-brand-300">
            faites une nouvelle demande
          </Link>
          .
        </p>
      )}
    </>
  );
}
