"use client"

/*
 * Row virtualization with @ui-sdk/core's createVirtualizer. The table keeps
 * its semantic <table>: visible rows render between two spacer rows, so
 * the sticky header, pinned columns and the Calculate row work as before.
 *
 * The root owns the virtualizer (to be able to scroll to a cell), while only
 * the rows subscribe to it: scrolling re-renders the body, not headers and Calculate.
 */

import {
  createVirtualizer,
  type Virtualizer,
  type VirtualItem,
} from "@ui-sdk/core"
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"

import { prefersTouch } from "./hooks"

/*
 * Before the viewport is measured (on the server, on reload and during hydration)
 * the virtualizer has no rows. Then the first rows are drawn, enough for a tall
 * screen, so the page arrives complete from the server instead of as an empty table.
 */
const FIRST_ROWS = 40
const ROW_HEIGHT = 32
function firstRows(count: number): VirtualItem[] {
  return Array.from({ length: Math.min(count, FIRST_ROWS) }, (_, index) => ({
    index,
    key: String(index),
    start: index * ROW_HEIGHT,
    size: ROW_HEIGHT,
  }))
}

export function useRowVirtualizer({
  count,
  keepIndex,
}: {
  count: number
  /** The row that holds focus, so it does not disappear when scrolled out of view. */
  keepIndex: number | null
}) {
  const [inst] = useState(() => {
    // Latest values are held in the factory's own closure; update() writes them from effects.
    let latest = { count, keep: keepIndex }
    // Read once: estimate() is called for every row.
    const rowHeight = prefersTouch() ? 44 : ROW_HEIGHT
    const virtual = createVirtualizer({
      count: () => latest.count,
      // Fixed rows: 32px (44px on touch), grid line included; no measuring needed.
      estimate: () => rowHeight,
      overscan: 6,
      keep: () => (latest.keep === null ? [] : [latest.keep]),
    })
    return {
      virtual,
      update: (next: { count: number; keep: number | null }) => {
        const counted = next.count !== latest.count
        latest = next
        if (counted) virtual.refresh()
      },
    }
  })

  useEffect(() => {
    inst.update({ count, keep: keepIndex })
  }, [inst, count, keepIndex])

  return {
    virtual: inst.virtual,
    connect: (el: HTMLElement | null) =>
      el ? inst.virtual.connect(el) : undefined,
  }
}

/** Renders only the visible rows, with spacer rows above and below. */
export function VirtualRows({
  virtual,
  count,
  span,
  renderRow,
}: {
  virtual: Virtualizer
  /** Number of rows, for the first rows before the viewport is measured. */
  count: number
  span: number
  renderRow: (index: number) => ReactNode
}) {
  const measured = useSyncExternalStore(
    virtual.subscribe,
    virtual.items,
    () => null
  )
  const fallback = useMemo(() => firstRows(count), [count])
  // An empty list of rows to show means "not measured yet", not "no rows".
  const unmeasured = !measured || (measured.length === 0 && count > 0)
  const items = unmeasured ? fallback : measured
  const first = items[0]
  const last = items.at(-1)
  const top = first ? first.start : 0
  const bottom = unmeasured
    ? 0
    : last
      ? Math.max(0, virtual.size() - (last.start + last.size))
      : 0
  return (
    <>
      {top > 0 && (
        <tr aria-hidden="true" className="rec-spacer">
          <td colSpan={span} style={{ height: top }} aria-hidden="true" />
        </tr>
      )}
      {items.map((item) => renderRow(item.index))}
      {bottom > 0 && (
        <tr aria-hidden="true" className="rec-spacer">
          <td colSpan={span} style={{ height: bottom }} aria-hidden="true" />
        </tr>
      )}
    </>
  )
}
