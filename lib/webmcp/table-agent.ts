/*
 * Tools an agent uses to drive a RecordTable: filters, sort, a new row, reset,
 * and a read of what is on screen. The same functions are registered on
 * document.modelContext (WebMCP) and called by the in-page chat.
 *
 * Filtering and sorting follow registry/record-table, so a tool result matches
 * the rows the table renders.
 */

import {
  matches,
  operatorsFor,
  valueless,
} from "../../registry/record-table/logic"
import type {
  ColumnType,
  FilterOperator,
} from "../../registry/record-table/types"

export type AgentValue = string | number | boolean | null

export type AgentColumn = {
  id: string
  header: string
  type: ColumnType
  /** Other names a person might use: "omsetning" for revenue, "kommune" for city. */
  aliases?: string[]
  /** Known values, so a request like "Oslo" can be matched without guessing. */
  values?: string[]
}

export type AgentRow = { id: string } & Record<string, AgentValue | undefined>

export type AgentFilter = {
  id: string
  columnId: string
  operator: FilterOperator
  value: string
}

export type AgentSort = { columnId: string; direction: "asc" | "desc" } | null

export type TableSnapshot = {
  rows: AgentRow[]
  filters: AgentFilter[]
  sort: AgentSort
}

export type TableController = {
  columns: AgentColumn[]
  getSnapshot: () => TableSnapshot
  setFilters: (filters: AgentFilter[]) => void
  setSort: (sort: AgentSort) => void
  /** values are keyed by column id. Return the row as it should be read back. */
  addRow: (values: Record<string, AgentValue>) => AgentRow
}

export type TableTool = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: { readOnlyHint?: boolean }
  execute: (input: unknown) => unknown
}

const OPERATORS: FilterOperator[] = [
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
]

/** Text columns also accept exact match, which the filter menu hides but the table applies. */
export function operatorsForAgent(type: ColumnType): FilterOperator[] {
  const ops = operatorsFor(type)
  if (
    type === "text" ||
    type === "domain" ||
    type === "date" ||
    type === "enrichment"
  ) {
    return [...new Set<FilterOperator>([...ops, "is", "isNot"])]
  }
  return ops
}

const empty = (v: AgentValue | undefined) =>
  v === null || v === undefined || v === ""

/** Rows on screen, in display order. Same rules as RecordTable. */
export function visibleRows(
  snapshot: TableSnapshot,
  columns: AgentColumn[]
): AgentRow[] {
  const byId = new Map(columns.map((c) => [c.id, c]))
  const live = snapshot.filters.filter(
    (f) => valueless.has(f.operator) || f.value.trim()
  )
  const filtered = live.length
    ? snapshot.rows.filter((row) =>
        live.every((f) => {
          const col = byId.get(f.columnId)
          if (!col) return true
          return matches(
            row,
            { type: col.type, accessor: (r) => cell(r, col.id) },
            f
          )
        })
      )
    : snapshot.rows.slice()
  if (!snapshot.sort) return filtered
  const col = byId.get(snapshot.sort.columnId)
  if (!col) return filtered
  const sign = snapshot.sort.direction === "asc" ? 1 : -1
  return [...filtered].sort((a, b) => {
    const va = cell(a, col.id)
    const vb = cell(b, col.id)
    if (empty(va) && empty(vb)) return 0
    if (empty(va)) return 1
    if (empty(vb)) return -1
    if (typeof va === "number" && typeof vb === "number")
      return (va - vb) * sign
    return String(va).localeCompare(String(vb), "nb") * sign
  })
}

function cell(row: AgentRow, id: string): AgentValue | undefined {
  return row[id] as AgentValue | undefined
}

export function resolveColumn(
  columns: AgentColumn[],
  name: string
): AgentColumn | undefined {
  const q = name.trim().toLowerCase()
  if (!q) return undefined
  return columns.find(
    (c) =>
      c.id.toLowerCase() === q ||
      c.header.toLowerCase() === q ||
      (c.aliases ?? []).some((a) => a.toLowerCase() === q)
  )
}

function columnGuide(columns: AgentColumn[]): string {
  return columns
    .map((c) => {
      const names = [c.id, ...(c.aliases ?? [])].join(", ")
      const ops = operatorsForAgent(c.type).join(", ")
      const values = c.values?.length
        ? ` Known values: ${c.values.join(", ")}.`
        : ""
      const unit =
        c.type === "currency" || c.type === "number"
          ? " Numeric. For revenue / omsetning the unit is million NOK, and direction desc lists the highest first."
          : ""
      return `- ${c.header} (${names}). Operators: ${ops}.${unit}${values}`
    })
    .join("\n")
}

function asRecord(input: unknown): Record<string, unknown> | null {
  if (typeof input === "string") {
    try {
      input = JSON.parse(input) as unknown
    } catch {
      return null
    }
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return null
  return input as Record<string, unknown>
}

function fail(error: string) {
  return { ok: false as const, error }
}

function viewOf(ctl: TableController) {
  const snapshot = ctl.getSnapshot()
  const rows = visibleRows(snapshot, ctl.columns)
  return {
    ok: true as const,
    filters: snapshot.filters.map(({ columnId, operator, value }) => ({
      columnId,
      operator,
      value,
    })),
    sort: snapshot.sort,
    totalRows: snapshot.rows.length,
    visibleRows: rows.length,
    rows: rows.slice(0, 15).map(publish),
  }
}

function publish(row: AgentRow): Record<string, AgentValue> {
  const out: Record<string, AgentValue> = { id: row.id }
  for (const [key, value] of Object.entries(row)) {
    if (key === "id") continue
    if (value === undefined) continue
    out[key] = value
  }
  return out
}

function coerce(col: AgentColumn, raw: unknown): AgentValue | { error: string } {
  if (raw == null || raw === "") return null
  if (col.type === "number" || col.type === "currency") {
    const n =
      typeof raw === "number"
        ? raw
        : Number(String(raw).replace(/\s/g, "").replace(",", "."))
    if (!Number.isFinite(n))
      return { error: `${col.header} needs a number (million NOK for revenue).` }
    return n
  }
  if (col.type === "boolean") {
    if (typeof raw === "boolean") return raw
    const s = String(raw).trim().toLowerCase()
    if (["true", "yes", "1", "ja"].includes(s)) return true
    if (["false", "no", "0", "nei"].includes(s)) return false
    return { error: `${col.header} needs true or false.` }
  }
  return String(raw)
}

const filterItemSchema = {
  type: "object",
  properties: {
    columnId: {
      type: "string",
      description:
        "Column id or alias. City is city / kommune / by. Revenue is revenue / omsetning.",
    },
    operator: { type: "string", enum: OPERATORS },
    value: {
      type: "string",
      description:
        'Comparison value. Omit for empty, notEmpty, isTrue and isFalse. "Oslo" for a city. Digits for revenue, in million NOK.',
    },
  },
  required: ["columnId", "operator"],
}

export function createTableTools(getController: () => TableController): TableTool[] {
  const guide = () => columnGuide(getController().columns)

  return [
    {
      name: "get_table_state",
      description:
        "Read the company table: columns (ids, aliases, operators, known values), the active filters and sort, and the rows currently visible in display order. Use this when a column id or a city name is unclear.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: () => {
        const ctl = getController()
        const view = viewOf(ctl)
        return {
          ...view,
          columns: ctl.columns.map((c) => ({
            id: c.id,
            header: c.header,
            type: c.type,
            aliases: c.aliases ?? [],
            operators: operatorsForAgent(c.type),
            values: c.values ?? [],
          })),
        }
      },
    },
    {
      name: "set_filters",
      description: () =>
        [
          "Replace the table's column filters. Every filter applies (AND). Pass an empty list to clear filters without changing the sort.",
          'Show only companies in Oslo with column "city" or "kommune", operator "contains" or "is", value "Oslo".',
          "Then call set_sort if the request also asks for an order, for example revenue / omsetning descending.",
          guide(),
        ].join("\n"),
      inputSchema: {
        type: "object",
        properties: {
          filters: {
            type: "array",
            items: filterItemSchema,
            description: "The filters to show. Empty clears them.",
          },
        },
        required: ["filters"],
      },
      execute: (input: unknown) => {
        const ctl = getController()
        const body = asRecord(input)
        const list = body?.filters
        if (!Array.isArray(list))
          return fail('Expected { filters: [{ columnId, operator, value }] }.')
        const next: AgentFilter[] = []
        for (const item of list) {
          const rec = asRecord(item)
          if (!rec || typeof rec.columnId !== "string")
            return fail("Each filter needs a columnId.")
          const col = resolveColumn(ctl.columns, rec.columnId)
          if (!col)
            return fail(
              `Unknown column "${rec.columnId}". Columns:\n${columnGuide(ctl.columns)}`
            )
          const operator = rec.operator
          if (
            typeof operator !== "string" ||
            !operatorsForAgent(col.type).includes(operator as FilterOperator)
          )
            return fail(
              `${col.header} does not support "${String(operator)}". Use ${operatorsForAgent(col.type).join(", ")}.`
            )
          const op = operator as FilterOperator
          let value = ""
          if (!valueless.has(op)) {
            if (typeof rec.value === "number") value = String(rec.value)
            else if (typeof rec.value === "string") value = rec.value
            else
              return fail(
                `${col.header} ${op} needs a value. For Oslo use "Oslo". For revenue use million NOK, for example "100".`
              )
          }
          next.push({
            id: `agent-${col.id}-${next.length}`,
            columnId: col.id,
            operator: op,
            value,
          })
        }
        ctl.setFilters(next)
        return viewOf(ctl)
      },
    },
    {
      name: "set_sort",
      description: () =>
        [
          "Sort the rows on screen. columnId is a column id or alias (revenue, omsetning, city, kommune, name, navn).",
          "direction desc lists the largest numbers first. Revenue / omsetning should be desc unless the person asks for the lowest.",
          "Pass columnId null to clear the sort and keep the filters.",
          guide(),
        ].join("\n"),
      inputSchema: {
        type: "object",
        properties: {
          columnId: {
            type: ["string", "null"],
            description: "Column id or alias. Null clears the sort.",
          },
          direction: {
            type: "string",
            enum: ["asc", "desc"],
            description: "desc = highest revenue first, or Z–A.",
          },
        },
        required: ["columnId"],
      },
      execute: (input: unknown) => {
        const ctl = getController()
        const body = asRecord(input)
        if (!body || !("columnId" in body))
          return fail('Expected { columnId, direction }.')
        if (body.columnId == null || body.columnId === "") {
          ctl.setSort(null)
          return viewOf(ctl)
        }
        if (typeof body.columnId !== "string")
          return fail("columnId must be a string or null.")
        const col = resolveColumn(ctl.columns, body.columnId)
        if (!col)
          return fail(
            `Unknown column "${body.columnId}". Columns:\n${columnGuide(ctl.columns)}`
          )
        const direction =
          body.direction === "asc" || body.direction === "desc"
            ? body.direction
            : col.type === "number" || col.type === "currency"
              ? "desc"
              : "asc"
        ctl.setSort({ columnId: col.id, direction })
        return viewOf(ctl)
      },
    },
    {
      name: "clear_filters_and_sort",
      description:
        "Show every row again. Clears column filters and sorting, and restores the original order.",
      inputSchema: { type: "object", properties: {} },
      execute: () => {
        const ctl = getController()
        ctl.setFilters([])
        ctl.setSort(null)
        return viewOf(ctl)
      },
    },
    {
      name: "add_row",
      description: () =>
        [
          "Add one company row at the end of the table. Keys are column ids or aliases.",
          "revenue / omsetning is million NOK. city / kommune is the city, for example Oslo.",
          guide(),
        ].join("\n"),
      inputSchema: addRowSchema(getController().columns),
      execute: (input: unknown) => {
        const ctl = getController()
        const body = asRecord(input)
        if (!body) return fail("Expected an object of column values.")
        const values: Record<string, AgentValue> = {}
        const unknown: string[] = []
        for (const [key, raw] of Object.entries(body)) {
          const col = resolveColumn(ctl.columns, key)
          if (!col) {
            unknown.push(key)
            continue
          }
          const value = coerce(col, raw)
          if (value && typeof value === "object" && "error" in value)
            return fail(value.error)
          values[col.id] = value
        }
        if (!Object.values(values).some((v) => v !== null && v !== ""))
          return fail("Give the new row at least a name.")
        const row = ctl.addRow(values)
        const view = viewOf(ctl)
        return {
          ...view,
          added: publish(row),
          ...(unknown.length
            ? { ignored: unknown, note: "Those keys are not columns." }
            : {}),
        }
      },
    },
  ].map(normalizeDescription)
}

function addRowSchema(columns: AgentColumn[]): Record<string, unknown> {
  const properties: Record<string, unknown> = {}
  for (const col of columns) {
    const names = [col.id, ...(col.aliases ?? [])].join(", ")
    properties[col.id] =
      col.type === "number" || col.type === "currency"
        ? {
            type: "number",
            description: `${col.header} (${names}). Million NOK for revenue / omsetning.`,
          }
        : col.type === "boolean"
          ? { type: "boolean", description: `${col.header} (${names}).` }
          : {
              type: "string",
              description: col.values?.length
                ? `${col.header} (${names}). For example ${col.values.slice(0, 8).join(", ")}.`
                : `${col.header} (${names}).`,
            }
  }
  return { type: "object", properties }
}

/** Descriptions that close over the current columns are resolved once, when the tool is built. */
function normalizeDescription(
  tool: Omit<TableTool, "description"> & {
    description: string | (() => string)
  }
): TableTool {
  return {
    ...tool,
    description:
      typeof tool.description === "function"
        ? tool.description()
        : tool.description,
  }
}

/** Definitions safe to send to the model. No execute functions. */
export function toolDefinitions(tools: TableTool[]) {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(tool.annotations ? { annotations: tool.annotations } : {}),
  }))
}

export const AGENT_INSTRUCTIONS = `You control the company table the user is looking at. The table changes as soon as you call a tool. Do not claim it changed unless a tool result says so.

For "vis bare selskaper i Oslo, sortert på omsetning" (only companies in Oslo, sorted by revenue):
1. set_filters with one filter: column city or kommune, operator contains (or is), value Oslo.
2. set_sort with column revenue or omsetning and direction desc, so the highest revenue is first.

Call get_table_state when you are unsure of a column id or which values exist. clear_filters_and_sort restores the full table. add_row adds a company. Reply in the user's language, in one or two short sentences, after the tools have run.`
