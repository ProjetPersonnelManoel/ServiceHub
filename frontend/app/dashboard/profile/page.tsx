import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getProvider } from "@/lib/providers";
import { getCategoryTree } from "@/lib/categories";
import { AccountForm } from "./AccountForm";
import { ProviderProfileForm } from "./ProviderProfileForm";

export const metadata: Metadata = { title: "Mon profil" };

const CARD = "rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30";
const LINK = "text-sm font-medium underline underline-offset-2";

// Mon profil : mes informations (tout le monde) et ma fiche publique (prestataires)
export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?from=/dashboard/profile");

  const isProvider = user.role === "PRESTATAIRE";
  const [provider, categories] = isProvider
    ? await Promise.all([getProvider(user.id), getCategoryTree()])
    : [null, []];

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Mon profil</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600 dark:text-brand-100/70">
        {isProvider
          ? "Vos informations de compte et la fiche que voient les clients."
          : "Vos informations de compte."}
      </p>

      <section className={CARD}>
        <h2 className="mb-4 font-medium">Mes informations</h2>
        <AccountForm user={user} />
        <Link href="/dashboard/password" className={`mt-4 inline-block ${LINK}`}>
          Changer mon mot de passe
        </Link>
      </section>

      {provider && (
        <section className={`mt-6 ${CARD}`}>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-medium">Ma fiche prestataire</h2>
            <Link href={`/dashboard/providers/${user.id}`} className={LINK}>
              Voir ma fiche publique
            </Link>
          </div>
          <p className="-mt-2 mb-5 text-sm text-zinc-600 dark:text-brand-100/70">
            Les clients la consultent avant d&apos;accepter votre proposition. Une fiche complète inspire
            confiance, surtout tant que vous n&apos;avez pas d&apos;évaluations.
          </p>
          <ProviderProfileForm profile={provider.profile} categories={categories} />
        </section>
      )}
    </div>
  );
}
