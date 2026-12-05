import { z } from "zod";

const PRIORITIES = ["BASSE", "NORMALE", "HAUTE", "URGENTE"] as const;

// Date du jour au format "YYYY-MM-DD" (heure locale du serveur)
const today = () => new Date().toLocaleDateString("en-CA");

// ----- Champs réutilisés par la création et la modification -----

const titleField = z
    .string("Titre requis")
    .trim()
    .min(5, "5 caractères minimum")
    .max(150, "150 caractères maximum");

const descriptionField = z
    .string("Description requise")
    .trim()
    .min(20, "Décrivez votre besoin en 20 caractères minimum")
    .max(5000, "5000 caractères maximum");

const categoryIdField = z
    .number("Catégorie requise")
    .int("Catégorie invalide")
    .positive("Catégorie invalide");

// Champs facultatifs : null = "effacer la valeur" lors d'une modification
const locationField = z.string().trim().max(255, "255 caractères maximum").nullable();

// decimal(10, 2) en base : 2 décimales maximum
const budgetField = z
    .number("Budget invalide")
    .positive("Le budget doit être positif")
    .max(99_999_999, "Budget trop élevé")
    .multipleOf(0.01, "2 décimales maximum")
    .nullable();

const priorityField = z.enum(PRIORITIES, "Priorité invalide");

// "2026-12-24" : format ISO, et pas dans le passé (comparer deux "YYYY-MM-DD" en texte fonctionne)
const desiredDateField = z
    .iso.date("Date invalide (format AAAA-MM-JJ)")
    .refine((d) => d >= today(), "La date ne peut pas être dans le passé")
    .nullable();

// ----- Création : POST /api/requests -----

export const requestCreateSchema = z.object({
    categoryId: categoryIdField,
    title: titleField,
    description: descriptionField,
    location: locationField.optional(),
    budget: budgetField.optional(),
    priority: priorityField.default("NORMALE"),
    desiredDate: desiredDateField.optional(),
});

// ----- Modification : PATCH /api/requests/:id -----

// Tous les champs sont optionnels, mais il en faut au moins un (sinon Drizzle plante sur un set vide)
export const requestUpdateSchema = z
    .object({
        categoryId: categoryIdField.optional(),
        title: titleField.optional(),
        description: descriptionField.optional(),
        location: locationField.optional(),
        budget: budgetField.optional(),
        priority: priorityField.optional(),
        desiredDate: desiredDateField.optional(),
    })
    .refine((d) => Object.values(d).some((v) => v !== undefined), {
        message: "Aucune modification fournie",
        path: ["title"],
    });

// ----- Liste et filtres : GET /api/requests?page=2&categoryId=5&q=fuite -----
// Tout arrive en texte dans l'URL : z.coerce convertit en nombre

export const requestListQuerySchema = z
    .object({
        page: z.coerce.number().int().min(1, "Page invalide").default(1),
        limit: z.coerce.number().int().min(1).max(50, "50 maximum par page").default(10),
        categoryId: z.coerce.number().int().positive("Catégorie invalide").optional(),
        q: z.string().trim().min(2, "2 caractères minimum").max(100).optional(), // mot-clé (titre ou description)
        location: z.string().trim().min(2, "2 caractères minimum").max(100).optional(),
        priority: priorityField.optional(),
        budgetMin: z.coerce.number().nonnegative("Budget invalide").optional(),
        budgetMax: z.coerce.number().positive("Budget invalide").optional(),
    })
    .refine(
        (d) => d.budgetMin === undefined || d.budgetMax === undefined || d.budgetMin <= d.budgetMax,
        { message: "Le budget minimum dépasse le maximum", path: ["budgetMax"] },
    );

// Id dans l'URL (/api/requests/:id)
export const requestIdParamSchema = z.object({
    id: z.coerce.number("Id invalide").int("Id invalide").positive("Id invalide"),
});

export type RequestCreateRequest = z.infer<typeof requestCreateSchema>;
export type RequestUpdateRequest = z.infer<typeof requestUpdateSchema>;
export type RequestListQuery = z.infer<typeof requestListQuerySchema>;