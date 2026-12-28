import type { InputHTMLAttributes } from "react";
import { PasswordInput } from "./PasswordInput";

const INPUT_CLASS =
  "h-11 rounded-lg border border-brand-200 bg-white px-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 aria-invalid:border-red-500 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 dark:border-brand-700/60 dark:disabled:bg-brand-950/30 dark:bg-brand-950/60 dark:focus:border-brand-400 dark:focus:ring-brand-400/20";

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  errors?: string[];
}

// Champ de formulaire avec label et messages d'erreur renvoyés par le backend (Zod)
// id : à préciser quand le même name apparaît plusieurs fois sur la page
// type="password" : ajoute un bouton pour afficher / masquer le mot de passe
export function FormField({ label, name, id = name, errors, ...props }: FormFieldProps) {
  const errorId = `${id}-error`;
  const hasError = !!errors?.length;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {props.type === "password" ? (
        <PasswordInput
          id={id}
          name={name}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={INPUT_CLASS}
          {...props}
        />
      ) : (
        <input
          id={id}
          name={name}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={INPUT_CLASS}
          {...props}
        />
      )}
      {hasError && (
        <p id={errorId} className="text-sm text-red-600 dark:text-red-400">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
