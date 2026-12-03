"use client"

import {
  Building03Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Dollar01Icon,
  Globe02Icon,
  Location01Icon,
  Tag01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import { MenuItem } from "@ui-sdk/react/menu"
import { useEffect, useMemo, useRef, useState } from "react"

import { AgentChat } from "@/components/webmcp/agent-chat"
import {
  visibleRows,
  type AgentFilter,
  type AgentRow,
  type AgentSort,
} from "@/lib/webmcp/table-agent"
import {
  useScrollSortedColumn,
  useTableWebMCP,
} from "@/lib/webmcp/use-table-webmcp"
import {
  RecordTable,
  type ColumnFilter,
  type RecordColumn,
  type SortState,
} from "@/registry/record-table/record-table"
import { Icon } from "@/registry/record-table/parts"

import { demoColumns, makeCompanies, owners, stages, type Company } from "./data"

const nok = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 })

export function Demo() {
  const [rows, setRows] = useState(() => makeCompanies())
  const [filters, setFilters] = useState<ColumnFilter[]>([])
  const [sort, setSort] = useState<SortState>(null)
  const rowsRef = useRef(rows)
  const filtersRef = useRef(filters)
  const sortRef = useRef(sort)
  useEffect(() => {
    rowsRef.current = rows
    filtersRef.current = filters
    sortRef.current = sort
  })

  const columns = useMemo<RecordColumn<Company>[]>(
    () => [
      { id: "name", header: "Company", icon: Building03Icon, type: "text", accessor: (r) => r.name, width: 220, editable: true, aggregate: "count" },
      { id: "city", header: "City", icon: Location01Icon, type: "text", accessor: (r) => r.city, width: 140, editable: true },
      { id: "domain", header: "Domain", icon: Globe02Icon, type: "domain", accessor: (r) => r.domain, width: 180, editable: true },
      { id: "owner", header: "Owner", icon: UserIcon, type: "person", accessor: (r) => r.owner, width: 160, editable: true, options: owners.map((value) => ({ value })) },
      { id: "stage", header: "Stage", icon: Tag01Icon, type: "tag", accessor: (r) => r.stage, width: 140, editable: true, options: stages.map((s) => ({ ...s })) },
      { id: "revenue", header: "Revenue", icon: Dollar01Icon, type: "currency", accessor: (r) => r.revenue, width: 140, editable: true, aggregate: "sum", format: (n) => `${nok.format(n)} MNOK` },
      { id: "employees", header: "Employees", icon: UserGroupIcon, type: "number", accessor: (r) => r.employees, width: 120, editable: true, aggregate: "avg" },
      { id: "founded", header: "Founded", icon: Calendar03Icon, type: "date", accessor: (r) => r.founded, width: 110, editable: true },
      { id: "active", header: "Active", icon: CheckmarkCircle02Icon, type: "boolean", accessor: (r) => r.active, width: 100, editable: true },
    ],
    []
  )

  const project = (company: Company): AgentRow => ({
    id: company.id,
    name: company.name,
    domain: company.domain,
    city: company.city,
    owner: company.owner,
    stage: company.stage,
    revenue: company.revenue,
    employees: company.employees,
    founded: company.founded,
    active: company.active,
  })

  const agent = useTableWebMCP({
    columns: demoColumns,
    getSnapshot: () => ({
      rows: rowsRef.current.map(project),
      filters: filtersRef.current,
      sort: sortRef.current,
    }),
    setFilters: (next: AgentFilter[]) => {
      filtersRef.current = next
      setFilters(next)
    },
    setSort: (next: AgentSort) => {
      sortRef.current = next
      setSort(next)
    },
    addRow: (values) => {
      const text = (key: string) => {
        const value = values[key]
        return value == null ? "" : String(value)
      }
      const num = (key: string) => {
        const value = values[key]
        return typeof value === "number" ? value : null
      }
      const company: Company = {
        id: `c${Date.now()}`,
        name: text("name"),
        domain: text("domain"),
        city: text("city"),
        owner: text("owner") || null,
        stage: text("stage") || "Lead",
        revenue: num("revenue"),
        employees: num("employees") ?? 1,
        founded: text("founded"),
        active: values.active !== false,
      }
      const next = [...rowsRef.current, company]
      rowsRef.current = next
      setRows(next)
      return project(company)
    },
  })

  useScrollSortedColumn(sort)

  const shown = visibleRows(
    { rows: rows.map(project), filters, sort },
    demoColumns
  )

  const commit = (rowId: string, columnId: string, value: string | boolean) =>
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r
        if (columnId === "revenue" || columnId === "employees") {
          const n = Number(String(value).replace(/[\s]/g, "").replace(",", "."))
          return { ...r, [columnId]: Number.isNaN(n) || value === "" ? null : n }
        }
        if (columnId === "active") return { ...r, active: value === true || value === "true" }
        return { ...r, [columnId]: value }
      })
    )

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      {
        id: `c${Date.now()}`,
        name: "",
        domain: "",
        city: "",
        owner: null,
        stage: "Lead",
        revenue: null,
        employees: 1,
        founded: "",
        active: true,
      },
    ])

  return (
    <div
      className="demo-frame"
      data-table-agent=""
      data-visible={shown.length}
      data-sort={sort ? `${sort.columnId}:${sort.direction}` : ""}
      data-filters={filters.map((filter) => `${filter.columnId}:${filter.operator}:${filter.value}`).join("|")}
      data-first={String(shown[0]?.name ?? "")}
    >
      <div className="demo-table">
        <RecordTable
          aria-label="Companies"
          data={rows}
          getRowId={(r) => r.id}
          columns={columns}
          filters={filters}
          onFiltersChange={setFilters}
          sort={sort}
          onSortChange={setSort}
          onCellCommit={commit}
          rowMenu={({ rowIds }) => (
            <>
              <MenuItem
                className="rec-item"
                onSelect={() => {
                  const picked = rows.filter((r) => rowIds.includes(r.id))
                  setRows((prev) => [
                    ...prev,
                    ...picked.map((r) => ({
                      ...r,
                      id: `${r.id}-${Date.now()}`,
                      name: `${r.name} (copy)`,
                    })),
                  ])
                }}
              >
                <Icon icon={Copy01Icon} className="rec-item-icon" />
                Duplicate
              </MenuItem>
              <MenuItem
                className="rec-item"
                onSelect={() => setRows((prev) => prev.filter((r) => !rowIds.includes(r.id)))}
              >
                <Icon icon={Delete02Icon} className="rec-item-icon" />
                Delete {rowIds.length > 1 ? `${rowIds.length} rows` : "row"}
              </MenuItem>
            </>
          )}
        >
          <RecordTable.Footer>
            <button type="button" className="demo-addrow" onClick={addRow}>
              + Add row
            </button>
          </RecordTable.Footer>
        </RecordTable>
      </div>
      <AgentChat
        variant="panel"
        webmcp={agent.webmcp}
        generation={agent.generation}
        definitions={agent.definitions}
        callTool={agent.callTool}
        modelContext={agent.modelContext}
      />
    </div>
  )
}
