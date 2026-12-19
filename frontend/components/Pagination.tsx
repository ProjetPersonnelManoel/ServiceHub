import Link from "next/link";

interface PaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  // Filtres actuels de l'URL, conservés d'une page à l'autre
  searchParams: Record<string, string | string[] | undefined>;
}

export function Pagination({ page, totalPages, basePath, searchParams }: PaginationProps) {
  if (totalPages <= 1) return null;

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (typeof value === "string" && value && key !== "page") query.set(key, value);
    }
    query.set("page", String(target));
    return `${basePath}?${query}`;
  };

  const linkClass =
    "h-9 rounded-lg border border-brand-200 px-3 text-sm font-medium leading-9 transition hover:bg-brand-50 dark:border-brand-700/60 dark:hover:bg-brand-900/40";

  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={linkClass}>
          ← Précédente
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-zinc-600 dark:text-brand-100/70">
        Page {page} sur {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={linkClass}>
          Suivante →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
