import { NotificationRepository } from "../repositories/notifications.repositories";
import { AuthRepository } from "../repositories/auth.repositories";
import { AppError } from "../utils/AppError";
import type { JwtPayload } from "../types/auth.types";
import type { NewNotification, Notification } from "../types/notifications.types";

const repo = new NotificationRepository();
const users = new AuthRepository();

// Liens vers les pages concernées (un seul endroit pour les construire)
export const links = {
  request: (requestId: number) => `/dashboard/requests/${requestId}`,
  discussion: (requestId: number, proposalId: number) =>
    `/dashboard/requests/${requestId}?discussion=${proposalId}#discussion-${proposalId}`,
  bookings: () => "/dashboard/bookings",
  providerProfile: (providerId: number) => `/dashboard/providers/${providerId}`,
};

// "Paul T." : le nom abrégé utilisé partout dans l'application
export async function shortName(userId: number): Promise<string> {
  const user = await users.findUserById(userId);
  return user ? `${user.firstName} ${user.lastName.charAt(0)}.` : "Un utilisateur";
}

// Données utiles seulement aux notifications : en cas d'erreur, liste vide plutôt qu'un échec de l'action
export async function safely<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch (err) {
    console.error("[notifications] destinataires non chargés :", err);
    return [];
  }
}

export function excerpt(text: string, max = 80): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}

export class NotificationService {
  // Appelé APRÈS une action réussie (proposition acceptée...). Ne fait jamais échouer cette action :
  // une notification perdue est moins grave qu'une acceptation refusée à cause d'elle
  async notify(build: () => Promise<NewNotification[] | NewNotification | null>): Promise<void> {
    try {
      const items = await build();
      if (!items) return;
      await repo.createMany((Array.isArray(items) ? items : [items]).filter((n) => n.userId));
    } catch (err) {
      console.error("[notifications] non enregistrée :", err);
    }
  }

  // Messages : met à jour la notification non lue de la conversation au lieu d'en empiler
  async notifyMessage(item: NewNotification): Promise<void> {
    try {
      await repo.upsertUnread(item);
    } catch (err) {
      console.error("[notifications] non enregistrée :", err);
    }
  }

  async list(user: JwtPayload): Promise<{ notifications: Notification[]; unreadCount: number }> {
    const [notifications, unreadCount] = await Promise.all([repo.findForUser(user.id), repo.countUnread(user.id)]);
    return { notifications, unreadCount };
  }

  async markRead(user: JwtPayload, id: number): Promise<void> {
    if (!(await repo.markRead(user.id, id))) throw new AppError(404, "Notification introuvable");
  }

  async markAllRead(user: JwtPayload): Promise<void> {
    await repo.markAllRead(user.id);
  }

  async markReadByLink(userId: number, link: string): Promise<void> {
    try {
      await repo.markReadByLink(userId, link);
    } catch (err) {
      console.error("[notifications] lecture non enregistrée :", err);
    }
  }
}
