"use client";

import { useState, type InputHTMLAttributes } from "react";

// Champ mot de passe avec un bouton "œil" pour afficher ce qu'on tape (et éviter les fautes de frappe).
// Utilisé par FormField quand type="password" : le reste du formulaire ne change pas
export function PasswordInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${className} w-full pr-11`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={visible}
        title={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-zinc-500 transition hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-brand-100/60 dark:hover:text-brand-200"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {visible ? (
            // Œil barré : cliquer pour masquer
            <>
              <path d="M3 3l18 18" />
              <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.6 4.2 9.6 7-.4 1.1-1.2 2.5-2.4 3.7" />
              <path d="M6.6 6.6C4.4 8 2.9 10.1 2.4 12c1 2.8 4.6 7 9.6 7 1.9 0 3.6-.6 5-1.5" />
              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            </>
          ) : (
            // Œil ouvert : cliquer pour afficher
            <>
              <path d="M2.4 12C3.4 9.2 7 5 12 5s8.6 4.2 9.6 7c-1 2.8-4.6 7-9.6 7s-8.6-4.2-9.6-7z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}
