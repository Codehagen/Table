/*
 * "Runs itself": a table's flow, read from what the table already has.
 * The source is the signals that fill the table. The steps are the enrichment
 * and action columns with "Run on new rows" on, in column order.
 * Nothing is saved here: the flow is a view of the columns. Shared by client
 * and server.
 */

import type { AutoRun } from "./auto-run"

export type FlowStep = {
  key: string
  label: string
  /** Where the step fetches from or sends to. */
  source: string
  /** Credits per match. 0: free. */
  price: number
  /** Weekly cap in credits. */
  weekly: number
  /** "Only run if" in plain words, or null. */
  condition: string | null
  /** Cells with a match in the column. */
  hits: number
}

export type FlowColumn = { key: string; label: string; src: string }

/** The steps that run by themselves, in column order. */
export function flowSteps(input: {
  columns: readonly FlowColumn[]
  autoRun: Readonly<Record<string, AutoRun>>
  priceOf: (key: string) => number
  conditionOf: (key: string) => string | null
  hitsOf: (key: string) => number
}): FlowStep[] {
  return input.columns
    .filter((c) => input.autoRun[c.key])
    .map((c) => ({
      key: c.key,
      label: c.label,
      source: c.src,
      price: input.priceOf(c.key),
      weekly: input.autoRun[c.key]!.weekly,
      condition: input.conditionOf(c.key),
      hits: input.hitsOf(c.key),
    }))
}

/** The columns that can be added as steps: those that don't run by themselves yet. */
export function flowCandidates(
  columns: readonly FlowColumn[],
  autoRun: Readonly<Record<string, AutoRun>>
): FlowColumn[] {
  return columns.filter((c) => !autoRun[c.key])
}

/** "2 credits", "1 credit" or "Free". */
export const priceText = (price: number) =>
  price ? `${price} ${price === 1 ? "credit" : "credits"}` : "Free"

/**
 * The steps the line shows. More than four are folded: the first two, the
 * number hidden, and the last one.
 */
export function foldSteps<T>(steps: readonly T[]): {
  head: T[]
  hidden: number
  tail: T[]
} {
  if (steps.length <= 4) return { head: [...steps], hidden: 0, tail: [] }
  return {
    head: steps.slice(0, 2),
    hidden: steps.length - 3,
    tail: steps.slice(-1),
  }
}

/**
 * The column order after the steps are moved. The steps swap places among
 * themselves: they take the slots they already had, in the new order. Columns
 * that aren't steps stay where they were.
 */
export function reorderColumns(
  order: readonly string[],
  keys: readonly string[]
): string[] {
  // A step that isn't in the order has no slot to swap into.
  const known = keys.filter((key) => order.includes(key))
  const slots = known.map((key) => order.indexOf(key)).sort((a, b) => a - b)
  const next = [...order]
  known.forEach((key, i) => {
    next[slots[i]!] = key
  })
  return next
}

/**
 * The steps with a condition on a step that now comes after them. A
 * condition can only look at something that has already run.
 */
export function brokenConditions(
  keys: readonly string[],
  dependsOn: (key: string) => string | null
): string[] {
  return keys.filter((key, i) => {
    const dep = dependsOn(key)
    return dep !== null && keys.indexOf(dep) > i
  })
}
