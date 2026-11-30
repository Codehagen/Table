/*
 * Showcase backend. Signalt talks to a database and its own servers; this demo
 * answers the same calls in the browser from a static snapshot (showcase.json),
 * with a short delay so runs look like runs.
 */

import data from "@/lib/demo/showcase.json"
import type { CreditState } from "@/lib/credits/catalog"
import type { WorkbookView } from "@/lib/data/workbook-view"

const raw = data as unknown as {
  workspace: { name: string }
  view: WorkbookView
  destinations: { provider: string; label: string }[]
  shell: {
    user: { name: string; email: string }
    credits: number
    quota: number
    workspace: {
      name: string
      tables: import("@/components/app-shell/nav").SideTable[]
      archived: import("@/components/app-shell/nav").SideTable[]
      signalNews: number
      openTables: string[]
    }
    notifications: import("@/lib/data/notifications").AppNotification[]
  }
}

/* ───────────── demo data ───────────── */

const first = ["Ingrid", "Magnus", "Sara", "Eirik", "Tone", "Jonas", "Kari", "Ola", "Silje", "Henrik",
  "Marte", "Anders", "Nora", "Lars", "Ida", "Thomas", "Hanne", "Emil", "Ane", "Sindre"]
const last = ["Nordli", "Fjeld", "Kvist", "Hansen", "Berg", "Larsen", "Olsen", "Pedersen", "Nilsen",
  "Kristiansen", "Jensen", "Karlsen", "Andersen", "Haugen", "Lie", "Moe", "Dahl", "Strand", "Bakke"]
const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const pick = <T,>(a: T[], seed: string) => a[hash(seed) % a.length]!

/** Rows whose enrichment cells start filled, so visitors see what a finished row looks like. */
const DONE_ROWS = 6
/** Enrichment columns that start empty on the other rows and fill when you run them. */
const ENRICH_KEYS = ["leder", "epost", "telefon", "omsetning", "passer", "nettside"]

/**
 * The snapshot, tuned for a demo: every company gets a CEO, email and phone (fictional, about 1 in
 * 12 still misses so it looks real), no invalid addresses, and most enrichment cells start empty.
 */
function prepare(src: typeof raw) {
  const rows = src.view.rows.map((r, i) => {
    const c = { ...r.company }
    const miss = (k: string) => hash(r.id + k) % 12 === 0
    if (!c.dagligLeder && !miss("leder"))
      c.dagligLeder = `${pick(first, r.id + "f")} ${pick(last, r.id + "l")}`
    if (!c.epost && c.dagligLeder && !miss("epost"))
      c.epost = `${c.dagligLeder.split(" ")[0]!.toLowerCase().replace(/[^a-z]/g, "")}@${c.domene}`
    if (c.epostStatus === "invalid" || c.epostStatus === "not found")
      c.epostStatus = c.epost ? "verified" : "not found"
    if (!c.telefon && !miss("telefon"))
      c.telefon = `+47 9${hash(r.id + "t") % 10}${hash(r.id + "u") % 10} ${String(hash(r.id) % 100).padStart(2, "0")} ${String(hash(r.id + "p") % 1000).padStart(3, "0")}`
    const cells = { ...r.cells }
    if (i >= DONE_ROWS) for (const k of ENRICH_KEYS) cells[k] = { s: "idle" }
    else for (const k of ENRICH_KEYS) if (cells[k]?.s === "err") cells[k] = { s: "idle" }
    return { ...r, company: c, cells }
  })
  return { ...src, view: { ...src.view, rows } }
}

export const snapshot = prepare(raw)

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

let balance = snapshot.shell.credits
let held = 0
export const credits = (): CreditState => ({
  balance,
  held,
  available: balance - held,
  granted: snapshot.shell.quota,
})
export const spend = (n: number) => {
  balance = Math.max(0, balance - n)
}

/** Run ids carry the column key, so later calls know what they belong to. */
let seq = 0
export const newRunId = (columnKey: string) => `run:${columnKey}:${++seq}`
export const columnOfRun = (runId: string) => runId.split(":")[1] ?? ""

export const rowById = (rowId: string) => snapshot.view.rows.find((r) => r.id === rowId)
export { hash }

export const ok = { ok: true as const }
