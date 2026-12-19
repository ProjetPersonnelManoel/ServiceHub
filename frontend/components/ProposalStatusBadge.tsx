import { PROPOSAL_STATUS_LABELS } from "@/lib/requestFormat";
import type { ProposalStatus } from "@/lib/types";

const STYLES: Record<ProposalStatus, string> = {
  EN_ATTENTE: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300",
  ACCEPTEE: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-950 dark:text-green-300",
  REFUSEE: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950 dark:text-red-300",
  RETIREE: "bg-zinc-100 text-zinc-600 ring-zinc-500/20 dark:bg-zinc-900 dark:text-zinc-400",
};

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}
    >
      {PROPOSAL_STATUS_LABELS[status]}
    </span>
  );
}
