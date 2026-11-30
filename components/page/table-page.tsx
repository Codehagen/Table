"use client"

import { Toolbar } from "@ui-sdk/react/toolbar"
import type { ComponentProps } from "react"

import "./page.css"

/*
 * Page frame for a page with a table (the workbook, Lists, Companies …):
 *
 *   <TablePage>
 *     <TablePageToolbar>
 *       <Toolbar aria-label="…" className="page-toolbar">
 *         …buttons (.wbk-tbtn), count (.page-count), search (.page-search)…
 *       </Toolbar>
 *     </TablePageToolbar>
 *     <TablePageStage>
 *       <RecordTable … />
 *       {selection.length > 0 && <TablePageActionBar aria-label="Selected rows">…</TablePageActionBar>}
 *     </TablePageStage>
 *   </TablePage>
 *
 * Search is classes, not a component, because the field varies (ToolbarInput in
 * a toolbar, Input elsewhere): <span className="page-search page-search-sm">
 * icon + <input className="page-search-input" /></span>.
 */

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

/** The root: fills the main surface, a column with the toolbar above and the stage below. */
export function TablePage({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("page-root", className)} {...props} />
}

/** The toolbar at the top, 40px with a hairline below. */
export function TablePageToolbar({
  className,
  ...props
}: ComponentProps<"div">) {
  return <div className={cx("page-toolbar-row", className)} {...props} />
}

/** The stage: the table fills it, and the action bar floats over it at the bottom. */
export function TablePageStage({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("page-stage", className)} {...props} />
}

/**
 * Floating bar with actions on selected rows. Only show it when something is
 * selected. It is a UI SDK toolbar, so arrow keys move between the buttons.
 */
export function TablePageActionBar({
  className,
  ...props
}: ComponentProps<typeof Toolbar>) {
  // UI SDK also takes className as a function of state; both forms work.
  return (
    <Toolbar
      className={
        typeof className === "function"
          ? (state) => cx("page-actionbar", className(state))
          : cx("page-actionbar", className)
      }
      {...props}
    />
  )
}
