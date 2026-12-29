import { vi } from "vitest";
import type { NewNotification, Notification } from "../src/types/notifications.types";
import { notificationStore } from "./notificationStore";

// Pour tous les tests : les notifications vont dans un tableau en mémoire (pas de MySQL).
// notifications.test.ts le lit (notificationStore.ts) pour vérifier qui a été prévenu
vi.mock("../src/repositories/notifications.repositories", () => ({
  NotificationRepository: class {
    async createMany(items: NewNotification[]) {
      for (const n of items) {
        notificationStore.items.push({
          id: notificationStore.nextId++, content: null, ...n, isRead: false, createdAt: new Date(),
        } as Notification);
      }
    }
    async upsertUnread(n: NewNotification) {
      const existing = notificationStore.items.find(
        (x) => x.userId === n.userId && x.type === n.type && x.link === n.link && !x.isRead,
      );
      if (!existing) return this.createMany([n]);
      Object.assign(existing, { title: n.title, content: n.content, createdAt: new Date() });
    }
    async findForUser(userId: number) {
      return notificationStore.items.filter((n) => n.userId === userId).reverse();
    }
    async countUnread(userId: number) {
      return notificationStore.items.filter((n) => n.userId === userId && !n.isRead).length;
    }
    async markRead(userId: number, id: number) {
      const n = notificationStore.items.find((x) => x.id === id && x.userId === userId);
      if (n) n.isRead = true;
      return !!n;
    }
    async markAllRead(userId: number) {
      for (const n of notificationStore.items) if (n.userId === userId) n.isRead = true;
    }
    async markReadByLink(userId: number, link: string) {
      for (const n of notificationStore.items) if (n.userId === userId && n.link === link) n.isRead = true;
    }
  },
}));
