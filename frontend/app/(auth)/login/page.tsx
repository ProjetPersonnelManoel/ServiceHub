import type { Metadata } from "next";
import Link from "next/link";
import { FormSuccess } from "@/components/FormSuccess";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { from, reset } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Connexion</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Content de vous revoir.
      </p>
      {/* Retour depuis "Nouveau mot de passe" */}
      {reset === "1" && (
        <div className="mb-4">
          <FormSuccess message="Mot de passe modifié. Connectez-vous avec le nouveau." />
        </div>
      )}
      <LoginForm from={typeof from === "string" ? from : undefined} />
      <p className="mt-3 text-right text-sm">
        <Link href="/forgot-password" className="text-brand-700 underline dark:text-brand-300">
          Mot de passe oublié ?
        </Link>
      </p>
      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-brand-100/70">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-medium text-brand-700 underline dark:text-brand-300">
          Créer un compte
        </Link>
      </p>
    </>
  );
}
