import { db } from "../db/connection";
import { notifications } from "../db/schema";
import { and, desc, eq } from "drizzle-orm";
import type { NewNotification, Notification } from "../types/notifications.types";

const LIST_LIMIT = 50;

export class NotificationRepository {
  async createMany(items: NewNotification[]): Promise<void> {
    if (items.length) await db.insert(notifications).values(items);
  }

  // Messages : une seule notification non lue par conversation. Un nouveau message la met à jour
  // (texte et date) au lieu d'en ajouter une à chaque fois
  async upsertUnread(item: NewNotification): Promise<void> {
    const [existing] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, item.userId),
          eq(notifications.type, item.type),
          eq(notifications.link, item.link),
          eq(notifications.isRead, false),
        ),
      )
      .limit(1);
    if (!existing) return this.createMany([item]);
    await db
      .update(notifications)
      .set({ title: item.title, content: item.content, createdAt: new Date() })
      .where(eq(notifications.id, existing.id));
  }

  // Les plus récentes d'abord (les 50 dernières suffisent pour l'affichage)
  async findForUser(userId: number): Promise<Notification[]> {
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(LIST_LIMIT);
  }

  async countUnread(userId: number): Promise<number> {
    return db.$count(notifications, and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  // false si la notification n'existe pas ou appartient à quelqu'un d'autre
  async markRead(userId: number, id: number): Promise<boolean> {
    const [result] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
    return result.affectedRows === 1 || (await this.exists(userId, id));
  }

  async markAllRead(userId: number): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  // Ouvrir la page concernée (ex. la discussion) vaut lecture
  async markReadByLink(userId: number, link: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.link, link), eq(notifications.isRead, false)));
  }

  private async exists(userId: number, id: number): Promise<boolean> {
    return (await db.$count(notifications, and(eq(notifications.id, id), eq(notifications.userId, userId)))) > 0;
  }
}
