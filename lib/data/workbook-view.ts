import type { Company } from "@/lib/demo/companies"
import type { Price } from "@/lib/credits/catalog"
import type { AutoRun } from "@/lib/workbook/auto-run"
import type { RunIf } from "@/lib/workbook/run-if"

/* Types for the table view. In Signalt it is loaded from the database; here it comes from showcase.json. */

export type ViewCell = {
  s: "idle" | "run" | "ok" | "none" | "err"
  v?: string
  src?: string
  ms?: number
  kr?: number
  trace?: {
    src: string
    res: "treff" | "ingen treff" | "ikke forsøkt"
    ms: number
    kr: number
  }[]
}

export type ViewRow = {
  id: string
  /** Added by a signal since you last saw the table or the notification. */
  fresh?: boolean
  /** The company's latest event in the last 14 days (rows you own). */
  signal?: { text: string; at: string }
  company: Company
  extra: Record<string, string>
  cells: Record<string, ViewCell>
}

export type ViewColumn = {
  key: string
  label: string
  src: string
  width: number
}

export type WorkbookView = {
  id: string
  slug: string
  name: string
  rows: ViewRow[]
  /** Custom text columns; the values live in the row's `x:<key>`. */
  inputs: { key: string; label: string; dataType: string; width: number }[]
  enrich: ViewColumn[]
  prices: Price[]
  /** Column keys in saved order. */
  columnOrder: string[]
  hidden: string[]
  /** Member names, for the owner picker. */
  members: string[]
  /** Saved signals that add new matches to the table. */
  sources: { id: string; name: string; paused: boolean }[]
  /** "Run on new rows" per column. */
  autoRun: Record<string, AutoRun>
  /** "Only run if" per column. */
  runIf: Record<string, RunIf>
  /**
   * Rows a signal added after "Run on new rows" was turned on,
   * that the column has not run yet. The client runs them while the table is open.
   */
  autoPending: Record<string, string[]>
}

/** The fields a row can override in `workbook_row.values`. */
export const ROW_FIELDS = [
  "navn",
  "domene",
  "orgnr",
  "kommune",
  "nace",
  "ansatte",
  "omsetning",
  "telefon",
  "epost",
] as const
