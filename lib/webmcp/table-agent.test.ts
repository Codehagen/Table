import assert from "node:assert/strict"

import { demoColumns, makeCompanies } from "../../app/table/data"
import { snapshot } from "../showcase/store"
import {
  createTableTools,
  visibleRows,
  type AgentFilter,
  type AgentRow,
  type AgentSort,
  type TableController,
  type TableTool,
} from "./table-agent"

type View = {
  ok: boolean
  error?: string
  visibleRows?: number
  added?: AgentRow
  columns?: { id: string; aliases: string[]; values: string[] }[]
}

function memory(rows: AgentRow[]) {
  let filters: AgentFilter[] = []
  let sort: AgentSort = null
  let data = rows
  const controller: TableController = {
    columns: demoColumns,
    getSnapshot: () => ({ rows: data, filters, sort }),
    setFilters: (next) => {
      filters = next
    },
    setSort: (next) => {
      sort = next
    },
    addRow: (values) => {
      const row: AgentRow = { id: `new-${data.length + 1}`, ...values }
      data = [...data, row]
      return row
    },
  }
  const tools = Object.fromEntries(
    createTableTools(() => controller).map((tool) => [tool.name, tool])
  ) as Record<string, TableTool>
  return {
    tools,
    view: () => visibleRows(controller.getSnapshot(), demoColumns),
    snapshot: () => controller.getSnapshot(),
  }
}

function run(tool: TableTool, input: unknown): View {
  return tool.execute(input) as View
}

const companies = makeCompanies().map((company) => ({
  id: company.id,
  name: company.name,
  city: company.city,
  revenue: company.revenue,
  stage: company.stage,
  active: company.active,
}))

const oslo = memory(companies)

assert.equal(
  run(oslo.tools.set_filters, {
    filters: [{ columnId: "kommune", operator: "contains", value: "Oslo" }],
  }).ok,
  true
)
const osloRows = oslo.view()
assert.ok(osloRows.length >= 8, `expected several Oslo rows, got ${osloRows.length}`)
assert.ok(osloRows.every((row) => String(row.city).toLowerCase().includes("oslo")))
assert.ok(osloRows.length < companies.length)

assert.equal(
  run(oslo.tools.set_sort, { columnId: "omsetning", direction: "desc" }).ok,
  true
)
const ranked = oslo.view()
for (let i = 1; i < ranked.length; i++) {
  assert.ok(
    Number(ranked[i - 1].revenue) >= Number(ranked[i].revenue),
    `${ranked[i - 1].name} should be ahead of ${ranked[i].name}`
  )
}
assert.equal(oslo.snapshot().sort?.columnId, "revenue")
assert.equal(oslo.snapshot().sort?.direction, "desc")
assert.equal(oslo.snapshot().filters[0]?.columnId, "city")

const state = run(oslo.tools.get_table_state, {})
assert.equal(state.visibleRows, ranked.length)
assert.ok(
  state.columns?.some(
    (column) =>
      column.id === "city" &&
      column.aliases.includes("kommune") &&
      column.values.includes("Oslo")
  )
)

assert.equal(run(oslo.tools.clear_filters_and_sort, {}).ok, true)
assert.equal(oslo.view().length, companies.length)
assert.equal(oslo.snapshot().sort, null)
assert.deepEqual(oslo.snapshot().filters, [])

const added = run(oslo.tools.add_row, { name: "Filmet AS", by: "Oslo", omsetning: 42 })
assert.equal(added.ok, true)
assert.equal(added.added?.city, "Oslo")
assert.equal(added.added?.revenue, 42)
assert.ok(oslo.snapshot().rows.some((row) => row.name === "Filmet AS"))

const unknown = run(oslo.tools.set_filters, {
  filters: [{ columnId: "planet", operator: "is", value: "Mars" }],
})
assert.equal(unknown.ok, false)
assert.match(unknown.error ?? "", /Unknown column/)
assert.equal(oslo.snapshot().filters.length, 0)

assert.match(oslo.tools.set_filters.description, /Oslo/)
assert.match(oslo.tools.set_sort.description, /omsetning/)

const narrow = memory(companies)
run(narrow.tools.set_filters, {
  filters: [{ columnId: "revenue", operator: "gt", value: "500" }],
})
const rich = narrow.view()
assert.ok(rich.length > 0)
assert.ok(rich.every((row) => Number(row.revenue) > 500))

const workbookColumns = [
  {
    id: "navn",
    header: "Company",
    type: "text" as const,
    aliases: ["name", "company", "selskap"],
  },
  {
    id: "kommune",
    header: "City",
    type: "text" as const,
    aliases: ["city", "by", "location", "sted"],
    values: [...new Set(snapshot.view.rows.map((row) => row.company.kommune))],
  },
  {
    id: "omsetning",
    header: "Revenue",
    type: "currency" as const,
    aliases: ["revenue", "arr", "turnover"],
  },
]
let wbRows: AgentRow[] = snapshot.view.rows.map((row) => ({
  id: row.id,
  navn: row.company.navn,
  kommune: row.company.kommune,
  omsetning: row.company.omsetning,
}))
let wbFilters: AgentFilter[] = []
let wbSort: AgentSort = null
const workbook = createTableTools(() => ({
  columns: workbookColumns,
  getSnapshot: () => ({ rows: wbRows, filters: wbFilters, sort: wbSort }),
  setFilters: (next) => {
    wbFilters = next
  },
  setSort: (next) => {
    wbSort = next
  },
  addRow: (values) => {
    const row: AgentRow = { id: "added", ...values }
    wbRows = [...wbRows, row]
    return row
  },
}))
const byName = Object.fromEntries(workbook.map((tool) => [tool.name, tool]))
assert.equal(
  run(byName.set_filters, {
    filters: [{ columnId: "by", operator: "is", value: "Oslo" }],
  }).ok,
  true
)
assert.equal(
  run(byName.set_sort, { columnId: "omsetning", direction: "desc" }).ok,
  true
)
const osloBoard = visibleRows(
  { rows: wbRows, filters: wbFilters, sort: wbSort },
  workbookColumns
)
assert.ok(osloBoard.length >= 10)
assert.ok(osloBoard.every((row) => row.kommune === "Oslo"))
assert.equal(osloBoard[0]?.navn, "Oslo Digitalbyrå AS")
assert.ok(
  Number(osloBoard[0]?.omsetning) >= Number(osloBoard[1]?.omsetning)
)

console.log(
  `webmcp table tools ok: ${ranked.length} Oslo rows, top ${ranked[0]?.name} at ${ranked[0]?.revenue} MNOK; workbook ${osloBoard.length} Oslo rows, top ${osloBoard[0]?.navn}`
)
