"use client"

import {
  Building03Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Dollar01Icon,
  Globe02Icon,
  Tag01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import { MenuItem } from "@ui-sdk/react/menu"
import { useMemo, useState } from "react"

import {
  RecordTable,
  type RecordColumn,
} from "@/registry/record-table/record-table"
import { Icon } from "@/registry/record-table/parts"

import { makeCompanies, owners, stages, type Company } from "./data"

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

export function Demo() {
  const [rows, setRows] = useState(() => makeCompanies())

  const columns = useMemo<RecordColumn<Company>[]>(
    () => [
      { id: "name", header: "Company", icon: Building03Icon, type: "text", accessor: (r) => r.name, width: 220, editable: true, aggregate: "count" },
      { id: "domain", header: "Domain", icon: Globe02Icon, type: "domain", accessor: (r) => r.domain, width: 200, editable: true },
      { id: "owner", header: "Owner", icon: UserIcon, type: "person", accessor: (r) => r.owner, width: 160, editable: true, options: owners.map((value) => ({ value })) },
      { id: "stage", header: "Stage", icon: Tag01Icon, type: "tag", accessor: (r) => r.stage, width: 150, editable: true, options: stages.map((s) => ({ ...s })) },
      { id: "arr", header: "ARR", icon: Dollar01Icon, type: "currency", accessor: (r) => r.arr, width: 130, editable: true, aggregate: "sum", format: (n) => usd.format(n) },
      { id: "employees", header: "Employees", icon: UserGroupIcon, type: "number", accessor: (r) => r.employees, width: 130, editable: true, aggregate: "avg" },
      { id: "founded", header: "Founded", icon: Calendar03Icon, type: "date", accessor: (r) => r.founded, width: 120, editable: true },
      { id: "active", header: "Active", icon: CheckmarkCircle02Icon, type: "boolean", accessor: (r) => r.active, width: 110, editable: true },
    ],
    []
  )

  const commit = (rowId: string, columnId: string, value: string | boolean) =>
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r
        if (columnId === "arr" || columnId === "employees") {
          const n = Number(String(value).replace(/[\s,$]/g, ""))
          return { ...r, [columnId]: Number.isNaN(n) || value === "" ? null : n }
        }
        return { ...r, [columnId]: value }
      })
    )

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      { id: `c${Date.now()}`, name: "", domain: "", owner: null, stage: "Lead", arr: null, employees: 1, founded: "", active: true },
    ])

  return (
    <RecordTable
      aria-label="Companies"
      data={rows}
      getRowId={(r) => r.id}
      columns={columns}
      onCellCommit={commit}
      rowMenu={({ rowIds }) => (
        <>
          <MenuItem
            className="rec-item"
            onSelect={() => {
              const picked = rows.filter((r) => rowIds.includes(r.id))
              setRows((prev) => [...prev, ...picked.map((r) => ({ ...r, id: `${r.id}-${Date.now()}`, name: `${r.name} (copy)` }))])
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
  )
}
