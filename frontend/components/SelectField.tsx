import type { SelectHTMLAttributes } from "react";

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  name: string;
  errors?: string[];
}

// Liste déroulante avec le même rendu que FormField (les <option> sont passées en children)
export function SelectField({ label, name, id = name, errors, children, ...props }: SelectFieldProps) {
  const errorId = `${id}-error`;
  const hasError = !!errors?.length;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        name={name}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className="h-11 rounded-lg border border-brand-200 bg-white px-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60 aria-invalid:border-red-500 dark:border-brand-700/60 dark:bg-brand-950/60 dark:focus:border-brand-400 dark:focus:ring-brand-400/20"
        {...props}
      >
        {children}
      </select>
      {hasError && (
        <p id={errorId} className="text-sm text-red-600 dark:text-red-400">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
