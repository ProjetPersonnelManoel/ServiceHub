import { cache } from "react";
import { backendFetch } from "./session";
import type { NotificationList } from "./types";

const EMPTY: NotificationList = { notifications: [], unreadCount: 0 };

// Notifications de l'utilisateur connecté. cache() : la cloche du menu et la page
// "Notifications" l'appellent pendant le même rendu, un seul appel au backend
export const getNotifications = cache(async (): Promise<NotificationList> => {
  const res = await backendFetch("/notifications");
  if (res.status === 401) return EMPTY;
  if (!res.ok) throw new Error("Impossible de charger vos notifications");
  return (await res.json()) as NotificationList;
});
