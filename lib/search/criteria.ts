/*
 * The criteria in company search: one per row in the panel. Each criterion owns some
 * fields in CompanyFilters, knows its name, which group it sits in and
 * how its value is shown. Plain data, so the server can use the same
 * catalog (for example for "No Revenue: 412 matches").
 *
 * Editing and icons live in components/search/filter-panel.tsx.
 */

import {
  emptyFilters,
  employeeBuckets,
  hasFields,
  orgForms,
  signalKinds,
  type CompanyFilters,
} from "./filters"
import { naceDivisions } from "./nace"

export type CriterionId =
  | "bransje"
  | "ikke-bransje"
  | "form"
  | "stiftet"
  | "inaktive"
  | "fylke"
  | "kommune"
  | "ikke-kommune"
  | "ansatte"
  | "omsetning"
  | "vekst"
  | "lonnsomhet"
  | "signaler"
  | "kontakt"
  | "lagt-til"

/** A value in the row: the name, plus the code in mono when there is one (NACE). */
export type CriterionValue = { label: string; code?: string }

export type Criterion = {
  id: CriterionId
  label: string
  group: string
  keys: (keyof CompanyFilters)[]
  /** Excludes matches ("Excluding …"): the value gets "not" in front. */
  exclude?: boolean
  /** The values as chips. Empty list: the criterion is not in use. */
  values: (f: CompanyFilters) => CriterionValue[]
  /** The whole value as text, for title and screen readers. */
  summary: (f: CompanyFilters) => string | null
}

const nb = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 })

export const naceLabel = (code: string) =>
  naceDivisions.find((d) => d.code === code)?.label ?? code

export const joinNb = (list: string[]) =>
  list.length <= 1
    ? (list[0] ?? "")
    : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`

export const rangeText = (a: number | null, b: number | null, unit = "") =>
  a === null && b === null
    ? null
    : a !== null && b !== null
      ? `${nb.format(a)}–${nb.format(b)}${unit}`
      : a !== null
        ? `over ${nb.format(a)}${unit}`
        : `under ${nb.format(b!)}${unit}`

const one = (s: string | null): CriterionValue[] => (s ? [{ label: s }] : [])
const fromValues = (v: CriterionValue[]) =>
  v.length ? joinNb(v.map((x) => x.label)) : null

const list = (
  id: CriterionId,
  label: string,
  group: string,
  key: "bransje" | "ikkeBransje" | "fylke" | "kommune" | "ikkeKommune" | "form",
  toValue: (v: string) => CriterionValue,
  exclude = false
): Criterion => {
  const values = (f: CompanyFilters) => f[key].map(toValue)
  return {
    id,
    label,
    group,
    keys: [key],
    exclude,
    values,
    summary: (f) => fromValues(values(f)),
  }
}

const nace = (code: string) => ({ label: naceLabel(code), code })
const plain = (v: string) => ({ label: v })
const formValue = (id: string) => ({
  label: orgForms.find((o) => o.id === id)?.label ?? id,
  code: id,
})

function ansatte(f: CompanyFilters): CriterionValue[] {
  const own = rangeText(f.ansatteMin, f.ansatteMax)
  const picked = employeeBuckets
    .filter((b) => f.ansatte.includes(b.id))
    .map((b) => ({ label: b.label }))
  return own ? [...picked, { label: own }] : picked
}

function signaler(f: CompanyFilters): CriterionValue[] {
  if (!f.signal.length) return []
  const period = f.signalDager === 365 ? "12 mo" : `${f.signalDager} days`
  return [
    ...f.signal.map((s) => ({
      label: signalKinds.find((k) => k.id === s)?.label ?? s,
    })),
    { label: `last ${period}` },
  ]
}

const build = (
  c: Omit<Criterion, "summary"> & { summary?: Criterion["summary"] }
): Criterion => ({ summary: (f) => fromValues(c.values(f)), ...c })

export const criteria: Criterion[] = [
  list("bransje", "Industry", "Company", "bransje", nace),
  list("ikke-bransje", "Excluded industry", "Company", "ikkeBransje", nace, true),
  list("form", "Legal form", "Company", "form", formValue),
  build({
    id: "stiftet",
    label: "Founded",
    group: "Company",
    keys: ["stiftetFra", "stiftetTil"],
    values: (f) =>
      one(
        f.stiftetFra !== null || f.stiftetTil !== null
          ? `${f.stiftetFra ?? "…"}–${f.stiftetTil ?? "…"}`
          : null
      ),
  }),
  build({
    id: "inaktive",
    label: "Liquidation and bankruptcy",
    group: "Company",
    keys: ["inaktive"],
    values: (f) => one(f.inaktive ? "Included" : null),
  }),
  list("fylke", "County", "Location", "fylke", plain),
  list("kommune", "Municipality", "Location", "kommune", plain),
  list("ikke-kommune", "Excluded municipality", "Location", "ikkeKommune", plain, true),
  build({
    id: "ansatte",
    label: "Employees",
    group: "Size",
    keys: ["ansatte", "ansatteMin", "ansatteMax"],
    values: ansatte,
  }),
  build({
    id: "omsetning",
    label: "Revenue",
    group: "Financials",
    keys: ["omsetningMin", "omsetningMax"],
    values: (f) => one(rangeText(f.omsetningMin, f.omsetningMax, " MNOK")),
  }),
  build({
    id: "vekst",
    label: "Growth",
    group: "Financials",
    keys: ["vekstMin"],
    values: (f) =>
      one(f.vekstMin !== null ? `over ${nb.format(f.vekstMin)}%` : null),
  }),
  build({
    id: "lonnsomhet",
    label: "Profitability",
    group: "Financials",
    keys: ["lonnsom", "positivEgenkapital"],
    values: (f) => [
      ...one(f.lonnsom ? "Positive profit" : null),
      ...one(f.positivEgenkapital ? "Positive equity" : null),
    ],
  }),
  build({
    id: "signaler",
    label: "Signals",
    group: "Signals",
    keys: ["signal", "signalDager"],
    values: signaler,
  }),
  build({
    id: "kontakt",
    label: "Contact data",
    group: "Contact",
    keys: ["har"],
    values: (f) =>
      f.har.map((h) => ({
        label: hasFields.find((x) => x.id === h)?.label ?? h,
      })),
  }),
  build({
    id: "lagt-til",
    label: "Already added",
    group: "Exclude",
    keys: ["bareNye"],
    values: (f) => one(f.bareNye ? "Hidden" : null),
  }),
]

export const criterion = (id: CriterionId) => criteria.find((c) => c.id === id)!

export const isActive = (c: Criterion, f: CompanyFilters) =>
  c.values(f).length > 0

/** The filters without this criterion. */
export function clearCriterion(
  c: Criterion,
  f: CompanyFilters
): CompanyFilters {
  const next = { ...f }
  for (const k of c.keys) (next as Record<string, unknown>)[k] = emptyFilters[k]
  return next
}

/** Most people start with these. Shown as suggestions until they are in use. */
export const suggestedCriteria: CriterionId[] = [
  "bransje",
  "fylke",
  "ansatte",
  "omsetning",
  "signaler",
]

/** Table column → the criterion that filters on it. */
export const criterionForColumn: Record<string, CriterionId> = {
  bransje: "bransje",
  kommune: "kommune",
  fylke: "fylke",
  ansatte: "ansatte",
  omsetning: "omsetning",
  vekst: "vekst",
  resultat: "lonnsomhet",
  stiftet: "stiftet",
  form: "form",
  domene: "kontakt",
  leder: "kontakt",
  telefon: "kontakt",
  signal: "signaler",
}
