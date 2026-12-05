import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree } from "@/lib/categories";
import { getMyRequests, getOpenRequests } from "@/lib/requests";
import { categoryLabels, formatBudget, formatDateTime, PRIORITIES, PRIORITY_LABELS } from "@/lib/requestFormat";
import type { ServiceRequest } from "@/lib/types";
import { CategorySelect } from "@/components/CategorySelect";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { Pagination } from "@/components/Pagination";
import { SelectField } from "@/components/SelectField";
import { StatusBadge } from "@/components/StatusBadge";

export const metadata: Metadata = { title: "Demandes" };

const BASE_PATH = "/dashboard/requests";

// Client : ses demandes (tous statuts). Prestataire et admin : les demandes ouvertes.
// Les filtres sont dans l'URL (?q=fuite&page=2) : un simple <form method="get">, sans JavaScript
export default async function RequestsPage({ searchParams }: PageProps<"/dashboard/requests">) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=${BASE_PATH}`);

  const params = await searchParams;
  const isClient = user.role === "CLIENT";
  const [result, categories] = await Promise.all([
    isClient ? getMyRequests(params) : getOpenRequests(params),
    getCategoryTree(),
  ]);
  const labels = categoryLabels(categories);
  const value = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const hasFilters = ["q", "categoryId", "location", "budgetMax", "priority"].some((k) => value(k));

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isClient ? "Mes demandes" : "Demandes ouvertes"}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {isClient
              ? "Suivez vos demandes de service et leur avancement."
              : "Les besoins publiés par les clients, en attente d'un prestataire."}
          </p>
        </div>
        {isClient && (
          <Link
            href={`${BASE_PATH}/new`}
            className="h-11 rounded-lg bg-zinc-900 px-4 text-sm font-medium leading-11 text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Nouvelle demande
          </Link>
        )}
      </div>

      <form
        method="get"
        className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <FormField
          label="Mot-clé"
          name="q"
          type="search"
          placeholder="Ex. fuite, prise…"
          defaultValue={value("q")}
          errors={result.ok ? undefined : result.errors?.q}
        />
        <CategorySelect
          categories={categories}
          placeholder="Toutes les catégories"
          defaultValue={value("categoryId")}
        />
        <FormField
          label="Lieu"
          name="location"
          placeholder="Ex. Rimouski"
          defaultValue={value("location")}
          errors={result.ok ? undefined : result.errors?.location}
        />
        <FormField
          label="Budget maximum ($)"
          name="budgetMax"
          type="number"
          min="1"
          step="1"
          defaultValue={value("budgetMax")}
          errors={result.ok ? undefined : result.errors?.budgetMax}
        />
        <SelectField label="Priorité" name="priority" defaultValue={value("priority")}>
          <option value="">Toutes</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </SelectField>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="h-11 flex-1 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Filtrer
          </button>
          {hasFilters && (
            <Link
              href={BASE_PATH}
              className="h-11 rounded-lg border border-zinc-300 px-4 text-sm font-medium leading-11 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Effacer
            </Link>
          )}
        </div>
      </form>

      <div className="mt-6">
        {!result.ok ? (
          <FormMessage message={result.message} />
        ) : result.data.requests.length === 0 ? (
          <EmptyState isClient={isClient} hasFilters={hasFilters} />
        ) : (
          <>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
              {result.data.pagination.total} demande{result.data.pagination.total > 1 ? "s" : ""}
            </p>
            <ul className="flex flex-col gap-3">
              {result.data.requests.map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  category={labels.get(request.categoryId) ?? "Catégorie inconnue"}
                />
              ))}
            </ul>
            <Pagination
              page={result.data.pagination.page}
              totalPages={result.data.pagination.totalPages}
              basePath={BASE_PATH}
              searchParams={params}
            />
          </>
        )}
      </div>
    </>
  );
}

function RequestCard({ request, category }: { request: ServiceRequest; category: string }) {
  return (
    <li>
      <Link
        href={`${BASE_PATH}/${request.id}`}
        className="block rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-medium">{request.title}</h2>
          <StatusBadge status={request.status} />
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
          {request.description}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>{category}</span>
          {request.location && <span>{request.location}</span>}
          <span>Budget : {formatBudget(request.budget)}</span>
          {request.priority !== "NORMALE" && <span>Priorité {PRIORITY_LABELS[request.priority].toLowerCase()}</span>}
          <span>Publiée le {formatDateTime(request.createdAt)}</span>
        </p>
      </Link>
    </li>
  );
}

function EmptyState({ isClient, hasFilters }: { isClient: boolean; hasFilters: boolean }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
      <p className="font-medium">
        {hasFilters
          ? "Aucune demande ne correspond à ces filtres."
          : isClient
            ? "Vous n'avez pas encore publié de demande."
            : "Aucune demande ouverte pour le moment."}
      </p>
      {isClient && !hasFilters && (
        <Link
          href={`${BASE_PATH}/new`}
          className="mt-3 inline-block text-sm font-medium underline underline-offset-2"
        >
          Publier ma première demande
        </Link>
      )}
    </div>
  );
}
