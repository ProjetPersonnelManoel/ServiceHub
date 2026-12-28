import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import { AuthRepository } from "../repositories/auth.repositories";
import { PasswordResetRepository } from "../repositories/passwordReset.repositories";
import { AppError } from "../utils/AppError";
import { sendMail } from "../utils/mailer";
import { SALT_ROUNDS } from "./auth.services";
import type { ForgotPasswordRequest, ResetPasswordRequest } from "../types/auth.types";

const users = new AuthRepository();
const tokens = new PasswordResetRepository();

const TOKEN_LIFETIME_MS = 30 * 60 * 1000; // 30 minutes
const RESEND_DELAY_MS = 60 * 1000; // au plus un email par minute pour un même compte
const APP_URL = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

// On stocke le hash : quelqu'un qui lit la base ne peut pas utiliser les jetons.
// SHA-256 suffit (pas besoin de bcrypt) : le jeton est aléatoire sur 256 bits, impossible à deviner
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class PasswordResetService {
  // Ne révèle jamais si l'email existe : l'appelant répond toujours la même chose
  async requestReset({ email }: ForgotPasswordRequest): Promise<void> {
    const user = await users.findUserByEmail(email);
    if (!user || !user.isActive) return;

    // Anti-spam : pas de nouvel email si le précédent a moins d'une minute
    const previous = await tokens.findForUser(user.id);
    if (previous && Date.now() - previous.createdAt.getTime() < RESEND_DELAY_MS) return;

    const token = randomBytes(32).toString("base64url");
    await tokens.replaceToken(user.id, hashToken(token), new Date(Date.now() + TOKEN_LIFETIME_MS));

    const link = `${APP_URL}/reset-password?token=${token}`;
    // Sans attendre l'envoi : la réponse prend le même temps, que le compte existe ou non
    sendMail({
      to: user.email,
      subject: "Réinitialiser votre mot de passe ServiceHub",
      text: [
        `Bonjour ${user.firstName},`,
        "",
        "Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 30 minutes, une seule fois) :",
        link,
        "",
        "Si vous n'avez rien demandé, ignorez cet email : votre mot de passe reste inchangé.",
      ].join("\n"),
      html: `<p>Bonjour ${escapeHtml(user.firstName)},</p>
<p>Pour choisir un nouveau mot de passe, cliquez sur ce lien (valable 30 minutes, une seule fois) :</p>
<p><a href="${link}">Choisir un nouveau mot de passe</a></p>
<p>Si vous n'avez rien demandé, ignorez cet email : votre mot de passe reste inchangé.</p>`,
    }).catch((err: unknown) => console.error("[mail] échec de l'envoi :", err));
  }

  async resetPassword({ token, password }: ResetPasswordRequest): Promise<void> {
    const invalid = new AppError(400, "Ce lien n'est plus valide. Faites une nouvelle demande.");
    const found = await tokens.findValid(hashToken(token));
    if (!found) throw invalid;

    const ok = await tokens.consume(found, await bcrypt.hash(password, SALT_ROUNDS), new Date());
    if (!ok) throw invalid;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
