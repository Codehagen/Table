/* Types for RecordTable. */

import type { Tick02Icon } from "@hugeicons/core-free-icons"
import type { ReactNode } from "react"

import type { TagTone } from "./cells"

export type IconT = typeof Tick02Icon

export type ColumnType =
  | "text"
  | "number"
  | "currency"
  | "domain"
  | "person"
  | "tag"
  | "date"
  | "boolean"
  | "enrichment"

export type Aggregate =
  | "none"
  | "count"
  | "empty"
  | "filled"
  | "percentFilled"
  | "sum"
  | "avg"
  | "min"
  | "max"

export type CellValue = string | number | boolean | null | undefined

export type ColumnOption = { value: string; label?: string; tone?: TagTone }

export type RecordColumn<T> = {
  id: string
  header: string
  icon?: IconT
  type: ColumnType
  accessor: (row: T) => CellValue
  width?: number
  editable?: boolean
  aggregate?: Aggregate
  /** Options for tag and person columns; gives a searchable picker when editing. */
  options?: ColumnOption[]
  /** Custom rendering of the cell. Default follows `type`. */
  cell?: (row: T) => ReactNode
  /** Number format for number/currency and sums. */
  format?: (value: number) => string
  /** Extra content on the right of the column header, e.g. a run button. */
  headerAddon?: ReactNode
  /** Extra <MenuItem>s at the bottom of the column menu, e.g. "Run column". */
  menuItems?: ReactNode
  /** Keyboard and validation when editing. Default follows `type`. */
  inputType?: InputKind
}

export type CellRef = { rowId: string; columnId: string }

export type InputKind = "text" | "email" | "tel" | "url" | "numeric" | "decimal"

/** type/inputMode for a data field. Domains get a URL keyboard, numbers a decimal keyboard. */
export type SortState = { columnId: string; direction: "asc" | "desc" } | null

export type FilterOperator =
  | "contains"
  | "notContains"
  | "is"
  | "isNot"
  | "gt"
  | "lt"
  | "eq"
  | "empty"
  | "notEmpty"
  | "isTrue"
  | "isFalse"

export type ColumnFilter = {
  id: string
  columnId: string
  operator: FilterOperator
  value: string
}

/** What a right-click menu applies to. */
export type RowMenuTarget = {
  /** The row that was right-clicked. */
  rowId: string
  /**
   * The rows the actions apply to: the whole selection if the row is selected, otherwise
   * only the row itself.
   */
  rowIds: string[]
  /** The column under the pointer, or null (the checkbox column). */
  columnId: string | null
}

export type RecordTableProps<T> = {
  data: T[]
  getRowId: (row: T) => string
  columns: RecordColumn<T>[]
  selection?: string[]
  defaultSelection?: string[]
  onSelectionChange?: (ids: string[]) => void
  activeCell?: CellRef | null
  defaultActiveCell?: CellRef | null
  onActiveCellChange?: (cell: CellRef | null) => void
  onCellCommit?: (
    rowId: string,
    columnId: string,
    value: string | boolean
  ) => void
  /** The title chip in the first column was pressed (or Enter on it). */
  onRowOpen?: (rowId: string) => void
  /** A cell that is not edited inline (e.g. enrichment) was opened. */
  onCellOpen?: (rowId: string, columnId: string) => void
  /** The row shown in an open sheet is highlighted. */
  openRowId?: string | null
  /**
   * Right-click menu on rows (also long press and Shift+F10). Return
   * <MenuItem>s; the table owns the menu and its position.
   */
  rowMenu?: (target: RowMenuTarget) => ReactNode
  /**
   * Save status per cell, key "rowId:columnId". "saving" shows a dot
   * (after 150ms), "saved" a check mark that draws in and fades out.
   */
  cellStatus?: Record<string, "saving" | "saved">
  /**
   * Shown instead of the rows when there are none to show: an empty table,
   * or a filter with no matches. Give a heading, one line and the action.
   */
  empty?: ReactNode
  /**
   * "Filter" in the column menu. Return true when the page handles it itself (for
   * example a page that filters on the server); otherwise the table's
   * own filter opens.
   */
  onColumnFilter?: (columnId: string) => boolean
  /** Content of the last column header, typically a "+ Add column" menu. */
  addColumn?: ReactNode
  /** Order of column ids. The first column is always pinned first. */
  columnOrder?: string[]
  defaultColumnOrder?: string[]
  onColumnOrderChange?: (order: string[]) => void
  hiddenColumns?: string[]
  defaultHiddenColumns?: string[]
  onHiddenColumnsChange?: (ids: string[]) => void
  sort?: SortState
  defaultSort?: SortState
  onSortChange?: (sort: SortState) => void
  filters?: ColumnFilter[]
  defaultFilters?: ColumnFilter[]
  onFiltersChange?: (filters: ColumnFilter[]) => void
  className?: string
  "aria-label"?: string
  children?: ReactNode
}
