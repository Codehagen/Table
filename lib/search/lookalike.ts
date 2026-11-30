/*
 * "Find similar": from one or more companies to a company search for
 * companies like them. Same industry (two-digit NACE), same county and
 * roughly the same size, and only companies the workspace does not already
 * have. Plain TypeScript with no server dependencies, so both company search
 * and the tables can use it in the browser.
 *
 *   lookalikeSearch([{ nace: "43.210", fylke: "Troms", ansatte: 24 }])
 *   // "bransje=43&fylke=Troms&ansatte=10-19,20-49,50-99&nye=1"
 *
 * Customer-based ICP in Knowledge (lib/knowledge/customers.ts) does the same for
 * the customers the user picks, but builds suggestions for the language model;
 * this goes straight to the search.
 */

import {
  emptyFilters,
  employeeBuckets,
  filtersToSearch,
  orgForms,
  type CompanyFilters,
} from "./filters"
import { fylker } from "./geo"

export type LookalikeSource = {
  /** The NACE code, often with text after it: "43.210 Electrical …". */
  nace: string | null
  fylke: string | null
  ansatte: number | null
  /** Legal form, e.g. AS. */
  form?: string | null
}

/** At most this many industries and counties; more is no longer "similar". */
const MAX_BRANSJER = 4
const MAX_FYLKER = 3

const fylkeNames = new Set(fylker.map((f) => f.navn))
const formIds = new Set<string>(orgForms.map((f) => f.id))

/** "43.210 Electrical …" → "43". */
function division(nace: string | null): string | null {
  const m = /^\s*(\d{2})/.exec(nace ?? "")
  return m ? m[1]! : null
}

/** Most frequent first, then first occurrence, so the order is stable. */
function byCount(values: (string | null)[]): string[] {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v)
}

/** The bucket the count falls in, plus its neighbors: 24 → 10–19, 20–49, 50–99. */
function bucketsAround(n: number): string[] {
  const i = employeeBuckets.findIndex((b) => b.max === null || n <= b.max)
  return employeeBuckets
    .slice(Math.max(0, i - 1), i + 2)
    .filter((b) => b.max !== 0 || n === 0)
    .map((b) => b.id)
}

/**
 * The filters for companies like the sources, or null when the sources do not
 * have enough to go on (neither industry nor employees).
 */
export function lookalikeFilters(
  sources: readonly LookalikeSource[]
): CompanyFilters | null {
  const bransje = byCount(sources.map((s) => division(s.nace))).slice(
    0,
    MAX_BRANSJER
  )
  const steder = byCount(
    sources.map((s) => (s.fylke && fylkeNames.has(s.fylke) ? s.fylke : null))
  )
  const ansatte = new Set<string>()
  for (const s of sources)
    if (typeof s.ansatte === "number" && s.ansatte >= 0)
      for (const b of bucketsAround(s.ansatte)) ansatte.add(b)
  if (!bransje.length && !ansatte.size) return null

  // Same form for all: include it, so sole proprietorships (ENK) don't mix with limited companies.
  // AS and ASA count as the same; ASA alone is too rare to search on.
  const forms = new Set(
    sources.map((s) => (s.form === "ASA" ? "AS" : (s.form ?? null)))
  )
  const [form] = forms
  const sameForm =
    forms.size === 1 && form && formIds.has(form)
      ? form === "AS"
        ? ["AS", "ASA"]
        : [form]
      : []

  return {
    ...emptyFilters,
    bransje,
    // Spread over many counties: location does not matter for similarity.
    fylke: steder.length <= MAX_FYLKER ? steder : [],
    ansatte: employeeBuckets.map((b) => b.id).filter((id) => ansatte.has(id)),
    form: sameForm,
    bareNye: true,
  }
}

/** The query string for /dashboard/selskaper, or null (see lookalikeFilters). */
export function lookalikeSearch(
  sources: readonly LookalikeSource[]
): string | null {
  const f = lookalikeFilters(sources)
  return f ? filtersToSearch(f) : null
}
