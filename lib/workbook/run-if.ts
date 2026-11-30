/*
 * "Only run if" for an enrichment column: one condition on another
 * column, like a table filter. Saved in the column's config as `runIf`.
 * Rows that don't meet it are skipped, both on "Run" and on
 * "Run on new rows". Shared by client and server.
 */

export const RUN_IF_OPERATORS = [
  "contains",
  "notContains",
  "is",
  "isNot",
  "gt",
  "lt",
  "eq",
  "empty",
  "notEmpty",
  "isTrue",
  "isFalse",
] as const

export type RunIf = {
  /** The column's key (id in the table). */
  column: string
  operator: (typeof RUN_IF_OPERATORS)[number]
  value: string
}

export function runIfOf(config: unknown): RunIf | null {
  const r = (config as { runIf?: unknown } | null)?.runIf as
    | Partial<RunIf>
    | undefined
  if (
    !r ||
    typeof r.column !== "string" ||
    typeof r.value !== "string" ||
    !(RUN_IF_OPERATORS as readonly string[]).includes(r.operator ?? "")
  )
    return null
  return { column: r.column, operator: r.operator!, value: r.value }
}

export const isRunIf = (v: unknown): v is RunIf =>
  runIfOf({ runIf: v }) !== null &&
  /^[a-zA-Z0-9:_-]{1,64}$/.test((v as RunIf).column) &&
  (v as RunIf).value.length <= 200
