/*
 * The company search filters, and how they appear in the URL. The URL is the
 * source of truth: the page reads the filters from it on the server, and the panel
 * writes them back with router.replace. So a search can be shared, bookmarked and opened from Agent.
 *
 *   /dashboard/selskaper?bransje=43,41&fylke=Troms&ansatte=10-19,20-49&omin=10
 *
 * Everything read from the URL is checked against fixed lists or number limits here,
 * so the query in lib/data/company-search.ts only gets valid values.
 */

import { kommuner, fylker } from "./geo"
import { naceDivisions } from "./nace"

export const employeeBuckets = [
  { id: "0", label: "None", min: 0, max: 0 },
  { id: "1-4", label: "1–4", min: 1, max: 4 },
  { id: "5-9", label: "5–9", min: 5, max: 9 },
  { id: "10-19", label: "10–19", min: 10, max: 19 },
  { id: "20-49", label: "20–49", min: 20, max: 49 },
  { id: "50-99", label: "50–99", min: 50, max: 99 },
  { id: "100-249", label: "100–249", min: 100, max: 249 },
  { id: "250+", label: "250+", min: 250, max: null },
] as const

export const orgForms = [
  { id: "AS", label: "Limited company (AS)" },
  { id: "ASA", label: "Public limited company (ASA)" },
  { id: "ENK", label: "Sole proprietorship (ENK)" },
  { id: "NUF", label: "Foreign company, Norwegian branch (NUF)" },
  { id: "DA", label: "Partnership, shared liability (DA)" },
  { id: "ANS", label: "General partnership (ANS)" },
  { id: "SA", label: "Cooperative (SA)" },
  { id: "STI", label: "Foundation" },
] as const

export const signalKinds = [
  { id: "new_ceo", label: "New CEO" },
  { id: "capital_increase", label: "Capital increase" },
  { id: "hiring", label: "Hiring" },
  { id: "annual_accounts", label: "New annual accounts" },
] as const

export const signalWindows = [30, 90, 365] as const

export const hasFields = [
  { id: "nettside", label: "Has website" },
  { id: "telefon", label: "Has phone" },
  { id: "leder", label: "Has CEO" },
] as const

export const sortKeys = [
  { id: "omsetning", label: "Revenue" },
  { id: "ansatte", label: "Employees" },
  { id: "vekst", label: "Growth" },
  { id: "resultat", label: "Operating profit" },
  { id: "stiftet", label: "Founded" },
  { id: "navn", label: "Name" },
] as const

export type SortKey = (typeof sortKeys)[number]["id"]
export type SignalKind = (typeof signalKinds)[number]["id"]

export type CompanyFilters = {
  /** Name, purpose or org no. */
  q: string
  bransje: string[]
  ikkeBransje: string[]
  fylke: string[]
  kommune: string[]
  ikkeKommune: string[]
  ansatte: string[]
  ansatteMin: number | null
  ansatteMax: number | null
  /** MNOK. */
  omsetningMin: number | null
  omsetningMax: number | null
  /** Percent, last year. */
  vekstMin: number | null
  lonnsom: boolean
  positivEgenkapital: boolean
  stiftetFra: number | null
  stiftetTil: number | null
  form: string[]
  /** Include companies in liquidation or bankruptcy. */
  inaktive: boolean
  signal: SignalKind[]
  signalDager: (typeof signalWindows)[number]
  har: string[]
  /** Hide companies the workspace already has. */
  bareNye: boolean
  sort: SortKey
  dir: "asc" | "desc"
}

export const emptyFilters: CompanyFilters = {
  q: "",
  bransje: [],
  ikkeBransje: [],
  fylke: [],
  kommune: [],
  ikkeKommune: [],
  ansatte: [],
  ansatteMin: null,
  ansatteMax: null,
  omsetningMin: null,
  omsetningMax: null,
  vekstMin: null,
  lonnsom: false,
  positivEgenkapital: false,
  stiftetFra: null,
  stiftetTil: null,
  form: [],
  inaktive: false,
  signal: [],
  signalDager: 90,
  har: [],
  bareNye: false,
  sort: "omsetning",
  dir: "desc",
}

/* ───────────── URL ───────────── */

type Params = Record<string, string | string[] | undefined>

const naceCodes = new Set(naceDivisions.map((d) => d.code))
const fylkeNames = new Set(fylker.map((f) => f.navn))
const kommuneNames = new Set(kommuner.map((k) => k.navn))
const buckets = new Set<string>(employeeBuckets.map((b) => b.id))
const forms = new Set<string>(orgForms.map((f) => f.id))
const signals = new Set<string>(signalKinds.map((s) => s.id))
const has = new Set<string>(hasFields.map((h) => h.id))
const sorts = new Set<string>(sortKeys.map((s) => s.id))

const one = (p: Params, k: string) => {
  const v = p[k]
  return (Array.isArray(v) ? v[0] : v) ?? ""
}
const list = (p: Params, k: string, allowed: Set<string>) =>
  [
    ...new Set(
      one(p, k)
        .split(",")
        .map((v) => v.trim())
    ),
  ]
    .filter((v) => allowed.has(v))
    .slice(0, 100)
const num = (p: Params, k: string, min: number, max: number) => {
  const raw = one(p, k).replace(",", ".")
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null
}

/** The filters from the URL. Unknown values are dropped. */
export function parseFilters(p: Params): CompanyFilters {
  const dager = Number(one(p, "dager"))
  const sort = one(p, "sorter")
  return {
    q: one(p, "q").trim().slice(0, 120),
    bransje: list(p, "bransje", naceCodes),
    ikkeBransje: list(p, "ikke-bransje", naceCodes),
    fylke: list(p, "fylke", fylkeNames),
    kommune: list(p, "kommune", kommuneNames),
    ikkeKommune: list(p, "ikke-kommune", kommuneNames),
    ansatte: list(p, "ansatte", buckets),
    ansatteMin: num(p, "amin", 0, 1_000_000),
    ansatteMax: num(p, "amax", 0, 1_000_000),
    omsetningMin: num(p, "omin", -1_000_000, 10_000_000),
    omsetningMax: num(p, "omax", -1_000_000, 10_000_000),
    vekstMin: num(p, "vekst", -100, 10_000),
    lonnsom: one(p, "lonnsom") === "1",
    positivEgenkapital: one(p, "ek") === "1",
    stiftetFra: num(p, "fra", 1800, 2100),
    stiftetTil: num(p, "til", 1800, 2100),
    form: list(p, "form", forms),
    inaktive: one(p, "inaktive") === "1",
    signal: list(p, "signal", signals) as SignalKind[],
    signalDager: (signalWindows as readonly number[]).includes(dager)
      ? (dager as CompanyFilters["signalDager"])
      : 90,
    har: list(p, "har", has),
    bareNye: one(p, "nye") === "1",
    sort: sorts.has(sort) ? (sort as SortKey) : "omsetning",
    dir: one(p, "retning") === "asc" ? "asc" : "desc",
  }
}

/** The filters as a query string, without the defaults. */
export function filtersToSearch(f: CompanyFilters): string {
  const p = new URLSearchParams()
  const set = (k: string, v: string | number | null | boolean | string[]) => {
    if (v === null || v === false || v === "") return
    if (Array.isArray(v)) {
      if (v.length) p.set(k, v.join(","))
      return
    }
    p.set(k, v === true ? "1" : String(v))
  }
  set("q", f.q.trim())
  set("bransje", f.bransje)
  set("ikke-bransje", f.ikkeBransje)
  set("fylke", f.fylke)
  set("kommune", f.kommune)
  set("ikke-kommune", f.ikkeKommune)
  set("ansatte", f.ansatte)
  set("amin", f.ansatteMin)
  set("amax", f.ansatteMax)
  set("omin", f.omsetningMin)
  set("omax", f.omsetningMax)
  set("vekst", f.vekstMin)
  set("lonnsom", f.lonnsom)
  set("ek", f.positivEgenkapital)
  set("fra", f.stiftetFra)
  set("til", f.stiftetTil)
  set("form", f.form)
  set("inaktive", f.inaktive)
  set("signal", f.signal)
  if (f.signal.length && f.signalDager !== 90) set("dager", f.signalDager)
  set("har", f.har)
  set("nye", f.bareNye)
  if (f.sort !== "omsetning") set("sorter", f.sort)
  if (f.dir !== "desc") set("retning", f.dir)
  // Commas are readable in the URL and safe in a query value.
  return p.toString().replaceAll("%2C", ",")
}

/* ───────────── number of active filters per section ───────────── */

export type FilterSection =
  | "selskap"
  | "bransje"
  | "sted"
  | "storrelse"
  | "okonomi"
  | "signaler"
  | "kontakt"
  | "ekskluder"

const n = (v: unknown) =>
  Array.isArray(v) ? v.length : v === null || v === false || v === "" ? 0 : 1

export function activeIn(f: CompanyFilters, s: FilterSection): number {
  switch (s) {
    case "selskap":
      return n(f.form) + n(f.stiftetFra) + n(f.stiftetTil) + n(f.inaktive)
    case "bransje":
      return n(f.bransje) + n(f.ikkeBransje)
    case "sted":
      return n(f.fylke) + n(f.kommune) + n(f.ikkeKommune)
    case "storrelse":
      return n(f.ansatte) + n(f.ansatteMin) + n(f.ansatteMax)
    case "okonomi":
      return (
        n(f.omsetningMin) +
        n(f.omsetningMax) +
        n(f.vekstMin) +
        n(f.lonnsom) +
        n(f.positivEgenkapital)
      )
    case "signaler":
      return n(f.signal)
    case "kontakt":
      return n(f.har)
    case "ekskluder":
      return n(f.bareNye)
  }
}

const sections: FilterSection[] = [
  "selskap",
  "bransje",
  "sted",
  "storrelse",
  "okonomi",
  "signaler",
  "kontakt",
  "ekskluder",
]

/** All active filters, the search field included. */
export const activeCount = (f: CompanyFilters) =>
  n(f.q.trim()) + sections.reduce((sum, s) => sum + activeIn(f, s), 0)

/* ───────────── name for a new table ───────────── */

/** "IT and software in Troms, 10–49 employees". For suggested table names. */
export function describeFilters(f: CompanyFilters): string {
  const what = f.bransje.length
    ? f.bransje
        .slice(0, 2)
        .map((c) => naceDivisions.find((d) => d.code === c)?.label ?? c)
        .join(" and ") + (f.bransje.length > 2 ? " etc." : "")
    : f.q.trim()
      ? // The search term as the name: "dental" becomes "Dental", without quotes.
        f.q.trim().charAt(0).toLocaleUpperCase("en-US") + f.q.trim().slice(1)
      : "Companies"
  const where = [...f.kommune, ...f.fylke]
  const place = where.length
    ? ` in ${where.slice(0, 2).join(" and ")}${where.length > 2 ? " etc." : ""}`
    : ""
  const picked = employeeBuckets.filter((b) => f.ansatte.includes(b.id))
  const lo = f.ansatteMin ?? picked[0]?.min
  const hiBucket = picked.at(-1)
  const hi = f.ansatteMax ?? (hiBucket ? hiBucket.max : undefined)
  const size =
    lo !== undefined || hi !== undefined
      ? `, ${lo ?? 0}${hi === null || hi === undefined ? "+" : `–${hi}`} employees`
      : ""
  return (what + place + size).slice(0, 80)
}
