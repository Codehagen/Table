import type { AppNotification } from "@/lib/data/notifications"
import { snapshot } from "@/lib/showcase/store"

let list: AppNotification[] = snapshot.shell.notifications

export async function fetchNotifications(): Promise<AppNotification[]> {
  return list
}
export async function markAllNotificationsRead() {
  list = list.map((n) => ({ ...n, unread: false }))
  return { ok: true as const }
}
export async function markNotificationRead(id: string) {
  list = list.map((n) => (n.id === id ? { ...n, unread: false } : n))
  return { ok: true as const }
}
export async function markSignalNotificationsRead(_slug?: string) {
  return { ok: true as const }
}
