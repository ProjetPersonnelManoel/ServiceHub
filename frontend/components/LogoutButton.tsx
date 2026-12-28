"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export function LogoutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function logout() {
    startTransition(async () => {
      // Le backend efface le cookie httpOnly (inaccessible depuis le JavaScript)
      await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <button
      onClick={logout}
      disabled={pending}
      className="h-9 whitespace-nowrap rounded-full border border-white/40 px-4 text-sm font-medium text-white transition hover:bg-white/15 disabled:opacity-60"
    >
      {pending ? "Déconnexion…" : "Se déconnecter"}
    </button>
  );
}
