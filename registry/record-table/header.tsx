"use client"

/*
 * Column header: grab handle to move the column, menu (sort, filter,
 * move, hide + the column's own options) and an optional extra such as ▶.
 */

import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  DragDropVerticalIcon,
  FilterHorizontalIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import type { KeyboardEvent, PointerEvent, Ref } from "react"

import { cx, isNum } from "./logic"
import { Icon } from "./parts"
import type { RecordColumn, SortState } from "./types"

export type HeaderAction =
  | "asc"
  | "desc"
  | "clear-sort"
  | "filter"
  | "hide"
  | "left"
  | "right"

export function HeaderCell<T>({
  column: c,
  pinned,
  index,
  last,
  sort,
  grabbed,
  dragging,
  instructionsId,
  thRef,
  onAction,
  onGripPointerDown,
  onGripKeyDown,
}: {
  column: RecordColumn<T>
  /** The title column: cannot be moved or hidden. */
  pinned: boolean
  /** Position among the movable columns (0 = right after the title). */
  index: number
  last: boolean
  sort: SortState
  grabbed: boolean
  dragging: boolean
  instructionsId: string
  thRef?: Ref<HTMLTableCellElement>
  onAction: (action: HeaderAction) => void
  onGripPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void
  onGripKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void
}) {
  const sorted = sort?.columnId === c.id ? sort.direction : null
  return (
    <th
      ref={thRef}
      data-th={c.id}
      data-grabbed={grabbed ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      className={cx("rec-th", pinned && "rec-sticky")}
      style={pinned ? { left: 32 } : undefined}
      aria-sort={
        sorted === "asc"
          ? "ascending"
          : sorted === "desc"
            ? "descending"
            : undefined
      }
    >
      <span className="rec-th-inner">
        {!pinned && (
          <button
            type="button"
            className="rec-grip"
            aria-label={`Move column ${c.header}`}
            aria-roledescription="movable column"
            aria-describedby={instructionsId}
            aria-pressed={grabbed}
            onPointerDown={onGripPointerDown}
            onKeyDown={onGripKeyDown}
          >
            <Icon icon={DragDropVerticalIcon} size={12} />
          </button>
        )}
        <Menu onAction={(v) => onAction(v as HeaderAction)}>
          <MenuTrigger className={cx("rec-th-btn", isNum(c.type) && "rec-num")}>
            {c.icon && <Icon icon={c.icon} className="rec-th-icon" />}
            <span className="rec-trunc">{c.header}</span>
            {sorted && (
              <Icon
                icon={sorted === "asc" ? ArrowUp01Icon : ArrowDown01Icon}
                size={12}
              />
            )}
          </MenuTrigger>
          <MenuContent className="rec-pop" align="start" sideOffset={2}>
            <MenuGroup>
              <MenuGroupLabel className="rec-label">{c.header}</MenuGroupLabel>
              <MenuItem value="asc" className="rec-item">
                <Icon icon={ArrowUp01Icon} className="rec-item-icon" />
                Sort ascending
              </MenuItem>
              <MenuItem value="desc" className="rec-item">
                <Icon icon={ArrowDown01Icon} className="rec-item-icon" />
                Sort descending
              </MenuItem>
              {sorted && (
                <MenuItem value="clear-sort" className="rec-item">
                  <Icon icon={Cancel01Icon} className="rec-item-icon" />
                  Clear sort
                </MenuItem>
              )}
              <MenuItem value="filter" className="rec-item">
                <Icon icon={FilterHorizontalIcon} className="rec-item-icon" />
                Filter
              </MenuItem>
            </MenuGroup>
            <MenuSeparator className="rec-sep" />
            <MenuItem
              value="left"
              className="rec-item"
              disabled={pinned || index === 0}
            >
              <Icon icon={ArrowLeft01Icon} className="rec-item-icon" />
              Move left
            </MenuItem>
            <MenuItem
              value="right"
              className="rec-item"
              disabled={pinned || last}
            >
              <Icon icon={ArrowRight01Icon} className="rec-item-icon" />
              Move right
            </MenuItem>
            <MenuItem value="hide" className="rec-item" disabled={pinned}>
              <Icon icon={ViewOffIcon} className="rec-item-icon" />
              Hide
            </MenuItem>
            {c.menuItems && (
              <>
                <MenuSeparator className="rec-sep" />
                {c.menuItems}
              </>
            )}
          </MenuContent>
        </Menu>
        {c.headerAddon}
      </span>
    </th>
  )
}

/** "Hidden columns (n)": shows them again. */
export function HiddenColumnsMenu<T>({
  columns,
  onShow,
}: {
  columns: RecordColumn<T>[]
  onShow: (id: string) => void
}) {
  if (!columns.length) return null
  return (
    <Menu onAction={(id) => onShow(id)}>
      <MenuTrigger
        className="rec-th-btn rec-hidden-btn"
        aria-label={`Hidden columns (${columns.length})`}
      >
        <Icon icon={ViewOffIcon} />
        {columns.length}
      </MenuTrigger>
      <MenuContent className="rec-pop" align="end" sideOffset={2}>
        <MenuGroup>
          <MenuGroupLabel className="rec-label">
            Hidden columns ({columns.length})
          </MenuGroupLabel>
          {columns.map((h) => (
            <MenuItem key={h.id} value={h.id} className="rec-item">
              {h.icon && <Icon icon={h.icon} className="rec-item-icon" />}
              {h.header}
              <span className="rec-item-ind rec-muted">Show</span>
            </MenuItem>
          ))}
        </MenuGroup>
      </MenuContent>
    </Menu>
  )
}
