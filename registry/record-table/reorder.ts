"use client"

/*
 * Column order with @ui-sdk/core's createReorder: drag a column header with
 * the pointer (copy over the page, auto-scroll at the edge) or move it with the keyboard
 * (Space/Enter lifts, arrow keys move, Home/End, Esc cancels).
 *
 * The draft lives in a small local store while something is moved; on drop the new
 * order goes to `onCommit`, which owns the controlled/uncontrolled state.
 */

import {
  createReorder,
  type ReorderDraft,
  type ReorderMessage,
} from "@ui-sdk/core"
import { useEffect, useState, useSyncExternalStore } from "react"

type State = { value: string[]; moving: ReorderDraft | null }

function createTinyStore(initial: State) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set: (patch: Partial<State>) => {
      state = { ...state, ...patch }
      for (const fn of listeners) fn()
    },
    subscribe: (fn: () => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i])

type Context = Parameters<typeof createReorder<State>>[0]

/**
 * Screen reader message for column reordering. `offset` is the number of
 * pinned columns in front, so the position matches what the user sees.
 */
export function columnMessage(
  { type, label: name, count, position, total }: ReorderMessage,
  offset = 0
) {
  const at = position + offset
  const of = `column ${at} of ${total + offset}`
  const label = count > 1 ? `${count} columns` : `“${name}”`
  if (type === "grab") {
    return `${label} picked up. Column ${at} of ${total + offset}. Use the arrow keys to move, space to drop, Escape to cancel.`
  }
  if (type === "move") return `${label}, ${of}.`
  if (type === "drop") return `${label} dropped in ${of}.`
  return `Move cancelled. ${label} is back in column ${at}.`
}

export function useColumnReorder({
  value,
  labels,
  offset = 0,
  onCommit,
}: {
  /** The order of the columns that can be moved (without the pinned title column). */
  value: string[]
  labels: Record<string, string>
  /** Pinned columns in front of the movable ones, for the announced position. */
  offset?: number
  onCommit: (next: string[]) => void
}) {
  const [inst] = useState(() => {
    // Latest callbacks are held in the factory's closure; update() writes them from an effect.
    let latest = { onCommit, labels, offset }
    const store = createTinyStore({ value, moving: null })
    const cleanups = new Set<() => void>()
    const reorder = createReorder<State>(
      {
        store,
        onDestroy: (fn: () => void) => cleanups.add(fn),
      } as unknown as Context,
      {
        slot: "column",
        key: "value",
        draft: "moving",
        set: (next) => {
          store.set({ value: next })
          latest.onCommit(next)
          return true
        },
        orientation: () => "horizontal",
        preview: true,
        createAutoScroll: { edge: 56, speed: 18 },
        label: (key) => latest.labels[key],
        message: (m) => columnMessage(m, latest.offset),
      }
    )
    return {
      store,
      reorder,
      cleanups,
      update: (next: typeof latest) => {
        latest = next
      },
    }
  })

  useEffect(() => {
    inst.update({ onCommit, labels, offset })
  })

  // Controlled value from outside: follow it when nothing is being moved.
  useEffect(() => {
    const s = inst.store.get()
    if (!s.moving && !same(s.value, value)) inst.store.set({ value })
  }, [inst, value])

  useEffect(
    () => () => {
      for (const fn of inst.cleanups) fn()
    },
    [inst]
  )

  const state = useSyncExternalStore(
    inst.store.subscribe,
    inst.store.get,
    inst.store.get
  )
  return { state, order: inst.reorder.order(state), reorder: inst.reorder }
}
