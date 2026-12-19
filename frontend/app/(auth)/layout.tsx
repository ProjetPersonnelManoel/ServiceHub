// Mise en page commune aux pages de connexion et d'inscription :
// bandeau en dégradé (comme l'en-tête de l'espace connecté) et carte du formulaire par-dessus
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative flex flex-1 flex-col items-center bg-brand-50 px-4 pb-12 dark:bg-brand-950">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-64 bg-linear-to-r from-brand-700 to-brand-alt"
      />
      <div className="relative mt-12 mb-8 text-center text-white">
        <p className="font-display text-3xl font-bold tracking-tight">ServiceHub</p>
        <p className="mt-1 text-sm text-brand-50">
          Les bons prestataires pour vos petits et grands travaux.
        </p>
      </div>
      <div className="relative w-full max-w-md rounded-2xl border border-brand-100 bg-white p-8 shadow-lg shadow-brand-900/10 dark:border-brand-800/60 dark:bg-brand-950">
        {children}
      </div>
    </main>
  );
}
