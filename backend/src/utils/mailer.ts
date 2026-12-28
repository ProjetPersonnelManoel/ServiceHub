import nodemailer, { type Transporter } from "nodemailer";
import "dotenv/config";

// Envoi d'emails par SMTP : fonctionne avec n'importe quel fournisseur (Brevo, Resend, Gmail...).
// Sans SMTP_HOST (développement), l'email est affiché dans la console à la place
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
const MAIL_FROM = process.env.MAIL_FROM ?? "ServiceHub <no-reply@localhost>";

let transporter: Transporter | null = null;
if (SMTP_HOST) {
  const port = Number(SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465, // 465 : TLS direct ; 587 : STARTTLS
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(mail: Mail): Promise<void> {
  if (transporter) {
    await transporter.sendMail({ from: MAIL_FROM, ...mail });
    return;
  }
  // En production, on n'écrit jamais le contenu (il contient un lien secret) dans les logs
  if (process.env.NODE_ENV === "production") {
    console.warn(`[mail] SMTP non configuré : email "${mail.subject}" non envoyé`);
    return;
  }
  console.log(`[mail] SMTP non configuré, email affiché ici\nÀ : ${mail.to}\nSujet : ${mail.subject}\n\n${mail.text}\n`);
}
