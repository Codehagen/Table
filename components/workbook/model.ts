"use client"

/* Model and demo logic for the workbook. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Rows and cells come from the database (lib/data/workbook-view.ts).
 * "Website contact" and the register columns (industry, employees, roles,
 * financials) are fetched on the server. resolve() is used for the demo seed and
 * for columns that don't have a source yet. Credits are charged in lib/credits.
 */

import {
  Add01Icon,
  Building03Icon,
  BubbleChatIcon,
  Call02Icon,
  CheckmarkSquare02Icon,
  Globe02Icon,
  Linkedin01Icon,
  Mail01Icon,
  Money03Icon,
  SmartPhone01Icon,
  UserIcon,
  UserMultipleIcon,
  SentIcon,
} from "@hugeicons/core-free-icons"

import { type EnrichmentState } from "@/components/records/cells"
import { capabilityOf, unitPrice, type Price } from "@/lib/credits/catalog"
import { nok, type Company } from "@/lib/demo/companies"

type IconT = typeof Add01Icon

/* ───────────── model ───────────── */

export type CellState = "idle" | "run" | "ok" | "none" | "err"
export type TraceRes = "treff" | "ingen treff" | "ikke forsøkt"
export type Trace = { src: string; res: TraceRes; ms: number; kr: number }
export type Cell = {
  s: CellState
  v?: string
  src?: string
  ms?: number
  kr?: number
  trace?: Trace[]
  /** When the cell finished in this session (epoch ms), for the tone. */
  at?: number
  /** The value before a new run, when the new one differs (the "changed" badge). */
  prev?: string
}

export type EnrichCol = {
  key: string
  label: string
  icon: IconT
  src: string
  kr: number
  width: number
}
export type InputCol = {
  key: string
  label: string
  icon: IconT
  /** Saved width. Empty: 140. */
  width?: number
}

export type WRow = {
  id: string
  /** Added by a signal since last visit: the dot next to the name. */
  fresh?: boolean
  /** The company's latest event in the last 14 days. */
  signal?: { text: string; at: string }
  company: Company
  extra: Record<string, string>
  cells: Record<string, Cell>
}

export type Source = { id: string; label: string; on: boolean }

export const stateOf: Record<CellState, EnrichmentState> = {
  idle: "idle",
  run: "running",
  ok: "value",
  none: "empty",
  err: "error",
}
export const stateLabel: Record<CellState, string> = {
  idle: "not run",
  run: "running",
  ok: "match",
  none: "no match",
  err: "error",
}
export const statusOf = (c?: Cell): CellState => c?.s ?? "idle"
export const filled = (c?: Cell) => c?.s === "ok"

export function hash(s: string) {
  let h = 0
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0
  h ^= h >>> 15
  return Math.imul(h, 2246822507) >>> 0
}

export const baseEnrich: EnrichCol[] = [
  {
    key: "leder",
    label: "CEO",
    icon: UserIcon,
    src: "Brreg",
    kr: 0,
    width: 160,
  },
  {
    key: "epost",
    label: "Email",
    icon: Mail01Icon,
    src: "Waterfall",
    kr: 2,
    width: 200,
  },
  {
    key: "telefon",
    label: "Phone",
    icon: Call02Icon,
    src: "Proff",
    kr: 1,
    width: 140,
  },
  {
    key: "omsetning",
    label: "Revenue",
    icon: Money03Icon,
    src: "Regnskap",
    kr: 1,
    width: 130,
  },
  {
    key: "passer",
    label: "Good fit?",
    icon: CheckmarkSquare02Icon,
    src: "Prompt",
    kr: 1,
    width: 150,
  },
]

export type CatalogItem = {
  key: string
  label: string
  icon: IconT
  kr: number
  src: string
}
export const catalog: { group: string; items: CatalogItem[] }[] = [
  {
    group: "Brønnøysund",
    items: [
      {
        key: "bransje",
        label: "Industry",
        icon: Building03Icon,
        kr: 0,
        src: "Brreg",
      },
      {
        key: "ansatte",
        label: "Employees",
        icon: UserMultipleIcon,
        kr: 0,
        src: "Brreg",
      },
      {
        key: "leder",
        label: "CEO",
        icon: UserIcon,
        kr: 0,
        src: "Brreg",
      },
      {
        key: "styreleder",
        label: "Chair",
        icon: UserIcon,
        kr: 0,
        src: "Brreg",
      },
      {
        key: "roller",
        label: "Roles",
        icon: UserMultipleIcon,
        kr: 0,
        src: "Brreg",
      },
    ],
  },
  {
    group: "Financials",
    items: [
      {
        key: "omsetning",
        label: "Revenue",
        icon: Money03Icon,
        kr: 1,
        src: "Regnskap",
      },
      {
        key: "resultat",
        label: "Profit",
        icon: Money03Icon,
        kr: 1,
        src: "Regnskap",
      },
    ],
  },
  {
    group: "Contact",
    items: [
      {
        key: "epost",
        label: "Email (waterfall)",
        icon: Mail01Icon,
        kr: 2,
        src: "Waterfall",
      },
      {
        key: "mobil",
        label: "Mobile",
        icon: SmartPhone01Icon,
        kr: 3,
        src: "Proff",
      },
      {
        key: "linkedin",
        label: "LinkedIn",
        icon: Linkedin01Icon,
        kr: 2,
        src: "LinkedIn",
      },
      {
        key: "nettside",
        label: "Website contact",
        icon: Globe02Icon,
        kr: 2,
        src: "Nettside",
      },
    ],
  },
  {
    group: "Prompt",
    items: [
      {
        key: "prompt",
        label: "Custom prompt",
        icon: BubbleChatIcon,
        kr: 1,
        src: "Prompt",
      },
      {
        key: "oppsummer",
        label: "Summarize website",
        icon: Globe02Icon,
        kr: 1,
        src: "Prompt",
      },
    ],
  },
]

export const initialSources: Source[] = [
  { id: "proff", label: "Proff", on: true },
  { id: "linkedin", label: "LinkedIn", on: true },
  { id: "nettside", label: "Nettside", on: true },
  { id: "hunter", label: "Hunter-style", on: false },
]

export const pool = [
  "Sara Lie",
  "Jonas Berg",
  "Ingrid Moe",
  "Erik Dahl",
  "Nora Strand",
  "Henrik Bakke",
]

/** What an enrichment finds for a row. Deterministic, so the same run gives the same answer. */
export function resolve(
  r: WRow,
  key: string,
  sources: Source[],
  stopFirst: boolean
): Cell {
  const b = r.company
  const h = hash(r.id + key)
  const ms = 180 + (h % 900)
  switch (key) {
    case "leder":
      return b.dagligLeder
        ? { s: "ok", v: b.dagligLeder, src: "Brreg", ms, kr: 0 }
        : { s: "none", src: "Brreg", ms, kr: 0 }
    case "epost": {
      const on = sources.filter((s) => s.on)
      if (b.epostStatus === "invalid")
        return { s: "err", v: "Invalid address", src: on[0]?.label, ms, kr: 0 }
      const hitAt = b.epost && on.length ? hash(r.id) % on.length : -1
      const trace: Trace[] = sources.map((s) => {
        const i = on.indexOf(s)
        if (!s.on) return { src: s.label, res: "ikke forsøkt", ms: 0, kr: 0 }
        if (hitAt < 0 || i < hitAt)
          return {
            src: s.label,
            res: "ingen treff",
            ms: 120 + (hash(s.id + r.id) % 500),
            kr: 0,
          }
        if (i === hitAt)
          return {
            src: s.label,
            res: "treff",
            ms: 140 + (hash(s.id + r.id) % 600),
            kr: 2,
          }
        return stopFirst
          ? { src: s.label, res: "ikke forsøkt", ms: 0, kr: 0 }
          : { src: s.label, res: "ingen treff", ms: 110, kr: 0 }
      })
      const hit = trace.find((t) => t.res === "treff")
      return hit && b.epost
        ? { s: "ok", v: b.epost, src: hit.src, ms: hit.ms, kr: 2, trace }
        : { s: "none", ms, kr: 0, trace }
    }
    case "telefon":
    case "mobil":
      return b.telefon
        ? { s: "ok", v: b.telefon, src: "Proff", ms, kr: 1 }
        : { s: "none", src: "Proff", ms, kr: 0 }
    case "omsetning":
      return b.omsetning
        ? {
            s: "ok",
            v: `NOK ${nok.format(b.omsetning)}M`,
            src: "Regnskap",
            ms,
            kr: 1,
          }
        : { s: "none", src: "Regnskap", ms, kr: 0 }
    case "resultat":
      return {
        s: "ok",
        v: `NOK ${nok.format(Math.round(b.omsetning * (b.vekst / 100) * 10) / 10)}M`,
        src: "Regnskap",
        ms,
        kr: 1,
      }
    case "passer":
    case "prompt":
      return {
        s: "ok",
        v:
          b.fit >= 65
            ? `Yes · ${b.fit}`
            : b.fit >= 45
              ? `Maybe · ${b.fit}`
              : `No · ${b.fit}`,
        src: "Prompt",
        ms: ms + 600,
        kr: 1,
      }
    case "styreleder":
      return { s: "ok", v: pool[h % pool.length], src: "Brreg", ms, kr: 0 }
    case "roller":
      return { s: "ok", v: `${2 + (h % 5)} roles`, src: "Brreg", ms, kr: 0 }
    case "linkedin":
      return h % 4 === 0
        ? { s: "none", src: "LinkedIn", ms, kr: 0 }
        : {
            s: "ok",
            v: `linkedin.com/company/${b.domene.split(".")[0] || "company"}`,
            src: "LinkedIn",
            ms,
            kr: 2,
          }
    case "oppsummer":
      return {
        s: "ok",
        v: `${b.nace.replace(/^[\d.]+\s*/, "")} in ${b.kommune}`,
        src: "Prompt",
        ms,
        kr: 1,
      }
    default:
      return { s: "none", ms, kr: 0 }
  }
}

/** The icon for an enrichment column, from the catalog. */
export function iconFor(key: string): IconT {
  // Action columns ("Send to HubSpot") send; they don't fetch.
  if (key.startsWith("crm-")) return SentIcon
  return (
    catalog.flatMap((g) => g.items).find((i) => i.key === key)?.icon ??
    baseEnrich.find((c) => c.key === key)?.icon ??
    Add01Icon
  )
}

/** Column from the database → the column the workbook draws, priced from the price list. */
export function toEnrichCol(
  c: { key: string; label: string; src: string; width: number },
  prices: readonly Price[]
): EnrichCol {
  return {
    ...c,
    icon: iconFor(c.key),
    kr: unitPrice(prices.filter((p) => p.capability === capabilityOf[c.key])),
  }
}

/**
 * Development: repeats the rows up to `count` to test virtualization
 * (?rows=5000). The copies only exist in the browser and are never saved.
 */
export function repeatRows(rows: WRow[], count?: number): WRow[] {
  if (!count || count <= rows.length || !rows.length) return rows
  return Array.from({ length: count }, (_, i) => {
    const base = rows[i % rows.length] as WRow
    return i < rows.length ? base : { ...base, id: `${base.id}~${i}` }
  })
}

/** The cell's status as the price list and the server see it. */
export const outcomeOf = (c: Cell): "ok" | "none" | "err" =>
  c.s === "ok" ? "ok" : c.s === "err" ? "err" : "none"

/** Display text for a trace result (the literals stay as internal keys). */
export const traceLabel: Record<TraceRes, string> = {
  treff: "match",
  "ingen treff": "no match",
  "ikke forsøkt": "not tried",
}

/** Display name for a source id (the ids are used to look up prices). */
const sourceNames: Record<string, string> = {
  Nettside: "Website",
  Regnskap: "Financials",
  Handling: "Action",
  "Hunter-lignende": "Hunter-like",
  lokal: "Local cache",
  nettside: "Website",
}
export const sourceLabel = (src: string) => sourceNames[src] ?? src

export const traceResult = {
  treff: "hit",
  "ingen treff": "miss",
  "ikke forsøkt": "skipped",
} as const satisfies Record<TraceRes, "hit" | "miss" | "skipped">

/** A new, empty row with no company. */
export function emptyCompany(id: string): Company {
  return {
    id,
    navn: "",
    orgnr: "",
    domene: "",
    kommune: "",
    fylke: "",
    nace: "",
    ansatte: 0,
    omsetning: 0,
    vekst: 0,
    stiftet: 0,
    dagligLeder: null,
    epost: null,
    epostStatus: "not found",
    telefon: null,
    fit: 0,
    fase: "New",
    eier: "",
    sistKontakt: "Never",
    kilde: "Nettside",
    opprettetAv: { navn: "You", type: "person" },
    opprettet: "Now",
    icp: false,
  }
}
