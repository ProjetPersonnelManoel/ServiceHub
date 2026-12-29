import type { Notification } from "../src/types/notifications.types";

// Tableau partagé entre tests/setup.ts (le faux repository) et les tests qui vérifient les notifications
type Store = { items: Notification[]; nextId: number };
const g = globalThis as typeof globalThis & { __notificationStore?: Store };

export const notificationStore: Store = (g.__notificationStore ??= { items: [], nextId: 1 });
