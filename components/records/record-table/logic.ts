/* Pure logic for RecordTable: filters, totals, input and small helpers. */

import type {
  Aggregate,
  CellValue,
  ColumnFilter,
  ColumnType,
  FilterOperator,
  InputKind,
  RecordColumn,
} from "./types"

export function inputPropsFor(kind: InputKind) {
  switch (kind) {
    case "email":
      return { type: "email", inputMode: "email" } as const
    case "tel":
      return { type: "tel", inputMode: "tel" } as const
    case "url":
      return { type: "text", inputMode: "url" } as const
    case "numeric":
      return { type: "text", inputMode: "numeric" } as const
    case "decimal":
      return { type: "text", inputMode: "decimal" } as const
    default:
      return { type: "text" } as const
  }
}

export const kindOf = (c: {
  type: ColumnType
  inputType?: InputKind
}): InputKind =>
  c.inputType ??
  (c.type === "domain"
    ? "url"
    : c.type === "number" || c.type === "currency"
      ? "decimal"
      : "text")

export const opLabel: Record<FilterOperator, string> = {
  contains: "contains",
  notContains: "does not contain",
  is: "is",
  isNot: "is not",
  gt: "greater than",
  lt: "less than",
  eq: "equals",
  empty: "is empty",
  notEmpty: "is not empty",
  isTrue: "is true",
  isFalse: "is false",
}

export function operatorsFor(t: ColumnType): FilterOperator[] {
  if (t === "boolean") return ["isTrue", "isFalse"]
  if (t === "number" || t === "currency")
    return ["gt", "lt", "eq", "empty", "notEmpty"]
  if (t === "tag" || t === "person") return ["is", "isNot", "empty", "notEmpty"]
  return ["contains", "notContains", "empty", "notEmpty"]
}
export const valueless = new Set<FilterOperator>([
  "empty",
  "notEmpty",
  "isTrue",
  "isFalse",
])

export function matches<T>(
  row: T,
  col: { type: ColumnType; accessor: (row: T) => CellValue },
  f: ColumnFilter
) {
  const v = col.accessor(row)
  const blank = v === null || v === undefined || v === ""
  switch (f.operator) {
    case "empty":
      return blank
    case "notEmpty":
      return !blank
    case "isTrue":
      return v === true
    case "isFalse":
      return v !== true
  }
  const q = f.value.trim().toLowerCase()
  if (!q) return true
  if (f.operator === "gt" || f.operator === "lt" || f.operator === "eq") {
    const n = Number(q.replace(/[\s,]/g, ""))
    if (Number.isNaN(n)) return true
    if (typeof v !== "number") return false
    return f.operator === "gt" ? v > n : f.operator === "lt" ? v < n : v === n
  }
  const s = blank ? "" : String(v).toLowerCase()
  if (f.operator === "is") return s === q
  if (f.operator === "isNot") return s !== q
  const hit = s.includes(q)
  return f.operator === "notContains" ? !hit : hit
}

/* ───────────── helpers ───────────── */

export const cx = (...c: (string | false | undefined | null)[]) =>
  c.filter(Boolean).join(" ")
export const nb = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 })
export const isNum = (t: ColumnType) => t === "number" || t === "currency"
export const isEmpty = (v: CellValue) =>
  v === null || v === undefined || v === ""
export const textEditable = (t: ColumnType) =>
  t === "text" ||
  t === "number" ||
  t === "currency" ||
  t === "domain" ||
  t === "date"

export const aggLabel: Record<Aggregate, string> = {
  none: "None",
  count: "Count",
  empty: "Count empty",
  filled: "Count filled",
  percentFilled: "Percent filled",
  sum: "Sum",
  avg: "Average",
  min: "Min",
  max: "Max",
}
export const aggShort: Record<Aggregate, string> = {
  ...aggLabel,
  empty: "Empty",
  filled: "Filled",
  percentFilled: "Filled",
}

export function aggregate<T>(
  kind: Aggregate,
  col: RecordColumn<T>,
  rows: T[]
): string | null {
  if (kind === "none") return null
  const vals = rows.map(col.accessor)
  const blanks = vals.filter(isEmpty).length
  const fmt = (n: number) => (col.format ? col.format(n) : nb.format(n))
  const nums = vals.filter((v): v is number => typeof v === "number")
  const agg = (f: (a: number[]) => number) =>
    nums.length ? fmt(Math.round(f(nums) * 10) / 10) : "—"
  switch (kind) {
    case "count":
      return nb.format(rows.length)
    case "empty":
      return nb.format(blanks)
    case "filled":
      return nb.format(rows.length - blanks)
    case "percentFilled":
      return `${rows.length ? Math.round(((rows.length - blanks) / rows.length) * 100) : 0}%`
    case "sum":
      return agg((a) => a.reduce((s, x) => s + x, 0))
    case "avg":
      return agg((a) => a.reduce((s, x) => s + x, 0) / a.length)
    case "min":
      return agg((a) => Math.min(...a))
    case "max":
      return agg((a) => Math.max(...a))
  }
}

export const parseNumber = (s: string) =>
  Number(s.replace(/[\s,]/g, ""))
