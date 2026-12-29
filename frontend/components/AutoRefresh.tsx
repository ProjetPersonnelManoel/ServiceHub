"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Pages dont le contenu peut changer à cause d'un AUTRE utilisateur
// (le client accepte une proposition, le prestataire démarre la réservation...)
// Les formulaires (nouvelle demande, modification, profil...) ne sont pas actualisés
const LIVE_PAGES = [
  /^\/dashboard$/,
  /^\/dashboard\/requests$/,
  /^\/dashboard\/requests\/\d+$/,
  /^\/dashboard\/proposals$/,
  /^\/dashboard\/bookings$/,
  /^\/dashboard\/messages$/,
  /^\/dashboard\/notifications$/,
];

const INTERVAL_MS = 5000;

// Redemande régulièrement les données au serveur, uniquement quand l'onglet est visible.
// router.refresh() ne recharge pas la page : il relance les Server Components et garde
// l'état des composants client (un texte en cours de saisie n'est pas perdu)
export function AutoRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const live = LIVE_PAGES.some((page) => page.test(pathname));

  useEffect(() => {
    if (!live) return;

    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (timer === undefined) timer = setInterval(() => router.refresh(), INTERVAL_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    // Onglet caché : on arrête. Retour sur l'onglet : actualisation immédiate, puis on reprend
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        start();
      } else {
        stop();
      }
    };

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [live, router]);

  return null;
}
