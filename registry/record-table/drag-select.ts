"use client"

import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react"

/*
 * Select several rows by dragging over the checkbox column, as in Gmail and Attio.
 *
 * - Press a box and drag up or down: every row you pass gets the same
 *   state as the first one got (selected or deselected).
 * - Shift-click selects everything between the previous box and this one.
 * - Near the edge of the table it scrolls by itself, so you can drag past what is visible.
 * - Touch scrolls as before; a long press opens the context menu instead.
 *
 * A plain click without movement lets the checkbox do the job itself.
 */

type Options = {
  /** Row ids in display order (after sorting and filtering). */
  ids: () => string[]
  selection: () => string[]
  setSelection: (ids: string[]) => void
  /**
   * The selection while dragging, before it is final. `null` when the drag is over.
   * Without it, every step goes straight to setSelection.
   */
  preview?: (ids: string[] | null) => void
  viewport: () => HTMLElement | null
}

const EDGE = 36
const SPEED = 14

export function useDragSelect({
  ids,
  selection,
  setSelection,
  preview,
  viewport,
}: Options) {
  const opts = useRef({ ids, selection, setSelection, preview, viewport })
  useEffect(() => {
    opts.current = { ids, selection, setSelection, preview, viewport }
  })
  const anchor = useRef<number | null>(null)
  const cleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => cleanup.current?.(), [])

  const pick = (from: number, to: number, on: boolean, base: string[]) => {
    const list = opts.current.ids()
    const range = list.slice(Math.min(from, to), Math.max(from, to) + 1)
    const set = new Set(base)
    for (const id of range) {
      if (on) set.add(id)
      else set.delete(id)
    }
    // Keep the display order, so the selected list is always stable.
    return list.filter((id) => set.has(id))
  }
  const apply = (from: number, to: number, on: boolean, base: string[]) =>
    opts.current.setSelection(pick(from, to, on, base))

  // The click that follows a drag or a shift-click must not toggle the box back.
  const swallowNextClick = () => {
    const stop = (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener("click", stop, { capture: true, once: true })
    // If no click came (released outside), clean up.
    setTimeout(() => window.removeEventListener("click", stop, true), 0)
  }

  const onPointerDown = (e: ReactPointerEvent, ri: number) => {
    if (e.button !== 0 || e.pointerType === "touch") return
    const list = opts.current.ids()
    const id = list[ri]
    if (id === undefined) return
    const base = opts.current.selection()

    if (e.shiftKey && anchor.current !== null) {
      e.preventDefault()
      apply(anchor.current, ri, true, base)
      anchor.current = ri
      swallowNextClick()
      return
    }

    anchor.current = ri
    const on = !base.includes(id)
    let last = ri
    let moved = false
    let pointer = { x: e.clientX, y: e.clientY }
    let frame = 0
    let latest: string[] | null = null
    const root = (e.currentTarget as HTMLElement).closest<HTMLElement>(
      ".rec-root"
    )

    const rowAt = (x: number, y: number) => {
      const el = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>("tr[data-ri]")
      return el ? Number(el.dataset.ri) : null
    }
    const update = () => {
      const idx = rowAt(pointer.x, pointer.y)
      if (idx === null || idx === last) return
      if (!moved) {
        moved = true
        root?.setAttribute("data-drag-selecting", "")
      }
      last = idx
      const next = pick(ri, idx, on, base)
      latest = next
      const show = opts.current.preview
      if (show) show(next)
      else opts.current.setSelection(next)
    }
    // One update per frame: pointermove can fire far more often than
    // the screen paints, and every new row repaints the whole table. If
    // the pointer skips several rows, they are handled in one step.
    let dirty = false
    const tick = () => {
      if (dirty) {
        dirty = false
        update()
      }
      const vp = opts.current.viewport()
      if (vp && moved) {
        const r = vp.getBoundingClientRect()
        const dy =
          pointer.y < r.top + EDGE
            ? -SPEED
            : pointer.y > r.bottom - EDGE
              ? SPEED
              : 0
        if (dy) {
          vp.scrollTop += dy
          update()
        }
      }
      frame = requestAnimationFrame(tick)
    }
    const move = (ev: PointerEvent) => {
      pointer = { x: ev.clientX, y: ev.clientY }
      dirty = true
    }
    const up = () => {
      // Last position before release, so no row is missed.
      if (dirty) update()
      // Now the parent gets the final selection, once.
      if (latest && opts.current.preview) {
        opts.current.setSelection(latest)
        opts.current.preview(null)
      }
      cleanup.current?.()
      if (moved) swallowNextClick()
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up, { once: true })
    window.addEventListener("pointercancel", up, { once: true })
    frame = requestAnimationFrame(tick)
    cleanup.current = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      cancelAnimationFrame(frame)
      root?.removeAttribute("data-drag-selecting")
      cleanup.current = null
    }
  }

  return { onPointerDown }
}
