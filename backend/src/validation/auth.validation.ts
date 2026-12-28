import { z } from "zod";

// trim + minuscules AVANT de vérifier le format (" Toto@Mail.com " devient valide)
const emailField = z
  .string("Email requis")
  .trim()
  .toLowerCase()
  .pipe(z.email("Email invalide"));

// Règles d'un nouveau mot de passe (inscription et changement)
const newPasswordField = z
  .string("Mot de passe requis")
  .min(8, "8 caractères minimum")
  .max(72, "72 caractères maximum"); // bcrypt ignore au-delà de 72 octets

export const registerSchema = z.object({
  email: emailField,
  password: newPasswordField,
  firstName: z.string("Prénom requis").trim().min(1, "Prénom requis").max(100),
  lastName: z.string("Nom requis").trim().min(1, "Nom requis").max(100),
  city: z.string("Ville requise").trim().min(1, "Ville requise").max(100),
  role: z.enum(["CLIENT", "PRESTATAIRE"]).optional(), // pas ADMIN à l'inscription !
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string("Mot de passe requis").min(1, "Mot de passe requis"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string("Mot de passe actuel requis")
      .min(1, "Mot de passe actuel requis"),
    newPassword: newPasswordField,
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "Le nouveau mot de passe doit être différent de l'actuel",
    path: ["newPassword"],
  });

// Mot de passe oublié : on ne demande que l'email
export const forgotPasswordSchema = z.object({ email: emailField });

// Nouveau mot de passe choisi depuis le lien reçu par email
export const resetPasswordSchema = z.object({
  token: z.string("Lien invalide").min(1, "Lien invalide").max(200, "Lien invalide"),
  password: newPasswordField,
});

// PATCH /api/auth/me : on n'envoie que ce qui change (l'email et le rôle ne se modifient pas ici)
export const updateMeSchema = z
  .object({
    firstName: z.string("Prénom invalide").trim().min(1, "Prénom requis").max(100).optional(),
    lastName: z.string("Nom invalide").trim().min(1, "Nom requis").max(100).optional(),
    city: z.string("Ville invalide").trim().min(1, "Ville requise").max(100).optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Aucune modification fournie",
    path: ["firstName"],
  });

// Les types sont déduits des schémas : plus besoin de les écrire à la main
export type RegisterRequest = z.infer<typeof registerSchema>;
export type LoginRequest = z.infer<typeof loginSchema>;
export type ChangePasswordRequest = z.infer<typeof changePasswordSchema>;
export type UpdateMeRequest = z.infer<typeof updateMeSchema>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;
