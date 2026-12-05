import { STATUS_LABELS } from "@/lib/requestFormat";
import type { RequestStatus } from "@/lib/types";

const STYLES: Record<RequestStatus, string> = {
  OUVERTE: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-950 dark:text-green-300",
  ATTRIBUEE: "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950 dark:text-blue-300",
  EN_COURS: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300",
  TERMINEE: "bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-900 dark:text-zinc-300",
  ANNULEE: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950 dark:text-red-300",
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
