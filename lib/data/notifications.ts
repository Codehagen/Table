export type NotificationKind =
  | "done"
  | "failed"
  | "cancelled"
  | "running"
  | "queued"
  | "signal"

export type AppNotification = {
  id: string
  kind: NotificationKind
  /** The column that ran. */
  column: string
  table: string
  slug: string
  rowCount: number
  doneCount: number
  creditsUsed: number
  /** Null when it was the user, or the user is deleted. */
  startedBy: string | null
  /** Started by "Run on new rows", not by a person. */
  auto?: boolean
  /** When it happened: finished, or started if not finished. ISO. */
  at: string
  unread: boolean
  /** New events in a saved signal (kind "signal"). */
  signal?: {
    id: string
    name: string
    count: number
    latest: string
    /** The signal fills a table: count is new rows there, not events. */
    table?: { slug: string; name: string }
  }
}
