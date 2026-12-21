import { formatRating, formatReviewCount } from "@/lib/requestFormat";
import type { RatingSummary } from "@/lib/types";

// "★ 4,5 (2 avis)", ou "Aucun avis" pour un nouveau prestataire
export function RatingSummaryBadge({ rating }: { rating: RatingSummary }) {
  if (rating.average === null) {
    return <span className="text-zinc-500">Aucun avis</span>;
  }
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className="text-accent-400">★</span>
      <span className="font-medium text-zinc-900 dark:text-brand-50">{formatRating(rating.average)}</span>
      <span className="text-zinc-500">({formatReviewCount(rating.count)})</span>
    </span>
  );
}
