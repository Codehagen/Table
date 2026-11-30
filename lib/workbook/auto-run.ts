/*
 * "Run on new rows" for an enrichment column: saved in the column's config as
 * `autoRun`. Applies to rows a signal adds after it was turned on.
 * The weekly cap is the credits the column's auto-runs can spend in seven days.
 * Shared by client and server.
 */

export const AUTO_RUN_WEEKLY = [100, 500, 2000] as const

export type AutoRun = {
  /** Max credits over seven days. */
  weekly: number
  /** ISO. Rows added before this aren't run automatically. */
  since: string
}

export function autoRunOf(config: unknown): AutoRun | null {
  const a = (config as { autoRun?: unknown } | null)?.autoRun as
    | Partial<AutoRun>
    | undefined
  if (!a || typeof a.weekly !== "number" || typeof a.since !== "string")
    return null
  return { weekly: a.weekly, since: a.since }
}

export const isAutoRunWeekly = (n: number) =>
  (AUTO_RUN_WEEKLY as readonly number[]).includes(n)
