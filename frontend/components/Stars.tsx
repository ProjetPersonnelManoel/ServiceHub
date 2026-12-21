// Affichage d'une note sur 5 en étoiles (lecture seule).
// Les étoiles sont décoratives : le texte lu par les lecteurs d'écran est dans aria-label
export function Stars({ rating, size = "text-base" }: { rating: number; size?: string }) {
  const rounded = Math.round(rating);
  return (
    <span role="img" aria-label={`${rating.toLocaleString("fr-CA")} sur 5`} className={`inline-flex ${size} leading-none`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          aria-hidden
          className={star <= rounded ? "text-accent-400" : "text-zinc-300 dark:text-brand-800"}
        >
          ★
        </span>
      ))}
    </span>
  );
}
