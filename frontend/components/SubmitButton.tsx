import type { ReactNode } from "react";

interface SubmitButtonProps {
  pending: boolean;
  children: ReactNode;
  pendingText: string;
}

export function SubmitButton({ pending, children, pendingText }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-11 rounded-lg bg-brand-600 text-sm font-medium text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-brand-500 dark:text-brand-950 dark:hover:bg-brand-400"
    >
      {pending ? pendingText : children}
    </button>
  );
}
