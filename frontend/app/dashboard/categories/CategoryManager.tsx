"use client";

import { useActionState, useState, useTransition } from "react";
import type { ButtonHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import type { Category, CategoryTree, FormState } from "@/lib/types";
import { FormField } from "@/components/FormField";
import { FormMessage } from "@/components/FormMessage";
import { SelectField } from "@/components/SelectField";
import { SubmitButton } from "@/components/SubmitButton";

const LOGIN_URL = "/login?from=/dashboard/categories";

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
}

// "" (option "Aucune") = catégorie principale
function toParentId(value: string): number | null {
  return value ? Number(value) : null;
}

// Gestion des catégories (administrateurs). Après chaque modification, router.refresh()
// relance le Server Component de la page qui recharge l'arbre depuis le backend.
export function CategoryManager({ categories }: { categories: CategoryTree[] }) {
  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-2xl border border-brand-100 bg-white p-6 dark:border-brand-800/60 dark:bg-brand-900/30">
        <h2 className="mb-4 font-medium">Nouvelle catégorie</h2>
        <CreateCategoryForm roots={categories} />
      </section>

      {categories.length === 0 ? (
        <p className="text-sm text-zinc-500">Aucune catégorie pour le moment.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {categories.map((root) => (
            <li
              key={root.id}
              className="rounded-2xl border border-brand-100 bg-white p-5 dark:border-brand-800/60 dark:bg-brand-900/30"
            >
              <CategoryItem
                category={root}
                roots={categories}
                hasChildren={root.children.length > 0}
              />
              {root.children.length > 0 && (
                <ul className="mt-3 flex flex-col gap-2 border-l border-brand-100 pl-4 dark:border-brand-800/60">
                  {root.children.map((child) => (
                    <li key={child.id}>
                      <CategoryItem category={child} roots={categories} hasChildren={false} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CreateCategoryForm({ roots }: { roots: CategoryTree[] }) {
  const router = useRouter();

  async function create(_prev: FormState, formData: FormData): Promise<FormState> {
    const values = {
      name: String(formData.get("name") ?? ""),
      parentId: String(formData.get("parentId") ?? ""),
    };

    try {
      await apiFetch<{ category: Category }>("/categories", {
        method: "POST",
        body: JSON.stringify({ name: values.name, parentId: toParentId(values.parentId) }),
      });
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 401) {
        router.replace(LOGIN_URL);
        return {};
      }
      // 409 = doublon sous le même parent : on l'affiche sous le nom
      if (err.status === 409) return { errors: { name: [err.message] }, values };
      return { message: err.message, errors: err.errors, values };
    }
    router.refresh();
    // On garde le parent choisi pour enchaîner plusieurs sous-catégories
    return {
      success: `Catégorie « ${values.name.trim()} » créée`,
      values: { name: "", parentId: values.parentId },
    };
  }

  const [state, formAction, pending] = useActionState(create, {});
  const v = state.values;

  return (
    // key : remonte le formulaire pour réappliquer les defaultValue après l'action
    <form key={JSON.stringify(v)} action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.errors ? undefined : state.message} />
      {state.success && (
        <p
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
        >
          {state.success}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Nom"
          name="name"
          required
          maxLength={100}
          placeholder="Ex. Plomberie"
          defaultValue={v?.name}
          errors={state.errors?.name}
        />
        <SelectField
          label="Catégorie parente"
          name="parentId"
          defaultValue={v?.parentId ?? ""}
          errors={state.errors?.parentId}
        >
          <option value="">Aucune (catégorie principale)</option>
          {roots.map((root) => (
            <option key={root.id} value={root.id}>
              {root.name}
            </option>
          ))}
        </SelectField>
      </div>

      <div>
        <SubmitButton pending={pending} pendingText="Création…">
          <span className="px-4">Créer la catégorie</span>
        </SubmitButton>
      </div>
    </form>
  );
}

interface CategoryItemProps {
  category: Category;
  roots: CategoryTree[];
  hasChildren: boolean;
}

function CategoryItem({ category, roots, hasChildren }: CategoryItemProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [deleting, startDelete] = useTransition();
  const isRoot = category.parentId === null;

  function remove() {
    if (!confirm(`Supprimer la catégorie « ${category.name} » ?`)) return;
    setDeleteError(undefined);
    startDelete(async () => {
      try {
        await apiFetch(`/categories/${category.id}`, { method: "DELETE" });
      } catch (e) {
        const err = toApiError(e);
        if (err.status === 401) router.replace(LOGIN_URL);
        // 409 : catégorie utilisée par des demandes ou des prestataires
        else setDeleteError(err.message);
        return;
      }
      router.refresh();
    });
  }

  if (editing) {
    return (
      <EditCategoryForm
        category={category}
        roots={roots}
        hasChildren={hasChildren}
        onClose={() => setEditing(false)}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className={isRoot ? "font-medium" : "text-sm text-brand-800 dark:text-brand-100"}>
          {category.name}
        </span>
        <div className="flex shrink-0 gap-2">
          <ActionButton onClick={() => setEditing(true)}>Modifier</ActionButton>
          <ActionButton
            onClick={remove}
            disabled={deleting || hasChildren}
            title={hasChildren ? "Supprimez d'abord les sous-catégories" : undefined}
            danger
          >
            {deleting ? "Suppression…" : "Supprimer"}
          </ActionButton>
        </div>
      </div>
      <FormMessage message={deleteError} />
    </div>
  );
}

interface EditCategoryFormProps extends CategoryItemProps {
  onClose: () => void;
}

function EditCategoryForm({ category, roots, hasChildren, onClose }: EditCategoryFormProps) {
  const router = useRouter();
  const fieldId = `category-${category.id}`;

  async function save(_prev: FormState, formData: FormData): Promise<FormState> {
    const values = {
      name: String(formData.get("name") ?? ""),
      parentId: String(formData.get("parentId") ?? ""),
    };
    // Un <select> désactivé n'est pas envoyé : on ne touche alors pas au parent
    const parentId = formData.has("parentId") ? toParentId(values.parentId) : undefined;

    try {
      await apiFetch<{ category: Category }>(`/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: values.name, parentId }),
      });
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 401) {
        router.replace(LOGIN_URL);
        return {};
      }
      if (err.status === 409) return { errors: { name: [err.message] }, values };
      return { message: err.message, errors: err.errors, values };
    }
    onClose();
    router.refresh();
    return {};
  }

  const [state, formAction, pending] = useActionState(save, {});
  const v = state.values;

  return (
    <form
      key={JSON.stringify(v)}
      action={formAction}
      className="flex flex-col gap-3 rounded-xl bg-brand-50 p-4 dark:bg-brand-950/40"
      noValidate
    >
      <FormMessage message={state.errors ? undefined : state.message} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label="Nom"
          name="name"
          id={`${fieldId}-name`}
          required
          maxLength={100}
          autoFocus
          defaultValue={v?.name ?? category.name}
          errors={state.errors?.name}
        />
        {/* 2 niveaux maximum : une catégorie qui a des sous-catégories reste principale */}
        <SelectField
          label="Catégorie parente"
          name="parentId"
          id={`${fieldId}-parent`}
          disabled={hasChildren}
          title={hasChildren ? "Cette catégorie a des sous-catégories" : undefined}
          defaultValue={v?.parentId ?? String(category.parentId ?? "")}
          errors={state.errors?.parentId}
        >
          <option value="">Aucune (catégorie principale)</option>
          {roots
            .filter((root) => root.id !== category.id)
            .map((root) => (
              <option key={root.id} value={root.id}>
                {root.name}
              </option>
            ))}
        </SelectField>
      </div>

      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Enregistrement…">
          <span className="px-4">Enregistrer</span>
        </SubmitButton>
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="h-11 rounded-lg border border-brand-200 px-4 text-sm font-medium transition hover:bg-brand-50 disabled:opacity-60 dark:border-brand-700/60 dark:hover:bg-brand-900/40"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  danger?: boolean;
}

function ActionButton({ danger, className, ...props }: ActionButtonProps) {
  return (
    <button
      type="button"
      className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
          : "border-brand-200 hover:bg-brand-50 dark:border-brand-700/60 dark:hover:bg-brand-900/40"
      } ${className ?? ""}`}
      {...props}
    />
  );
}
