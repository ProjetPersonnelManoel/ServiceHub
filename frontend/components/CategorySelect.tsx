import type { SelectHTMLAttributes } from "react";
import type { CategoryTree } from "@/lib/types";
import { SelectField } from "./SelectField";

interface CategorySelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  categories: CategoryTree[];
  label?: string;
  name?: string;
  errors?: string[];
  // Texte de la première option (ex. "Toutes les catégories" pour un filtre)
  placeholder?: string;
}

// Choix d'une sous-catégorie : la catégorie principale sert de titre de groupe
// (non sélectionnable), seules ses sous-catégories sont des options
export function CategorySelect({
  categories,
  label = "Catégorie",
  name = "categoryId",
  placeholder = "Choisir une catégorie",
  ...props
}: CategorySelectProps) {
  return (
    <SelectField label={label} name={name} {...props}>
      <option value="">{placeholder}</option>
      {categories
        .filter((root) => root.children.length > 0)
        .map((root) => (
          <optgroup key={root.id} label={root.name}>
            {root.children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </optgroup>
        ))}
    </SelectField>
  );
}
