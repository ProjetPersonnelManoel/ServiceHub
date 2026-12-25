import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = { title: "Changer mon mot de passe" };

export default async function PasswordPage() {
  // Le layout ne vérifie pas la session : chaque page protégée le fait elle-même
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/password");

  return (
    <div className="max-w-md">
      <Link href="/dashboard/profile" className="text-sm text-zinc-600 hover:underline dark:text-brand-100/70">
        ← Mon profil
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Changer mon mot de passe</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        Vous resterez connecté après la modification.
      </p>
      <div className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <ChangePasswordForm />
      </div>
    </div>
  );
}
