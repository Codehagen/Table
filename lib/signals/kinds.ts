/*
 * The events Signals shows. Shared by client and server. "accounts" is not
 * a row in company_event but filed annual accounts with a clear change
 * (lib/data/signals.ts): everyone files every year, so only the change is a signal.
 */

export const SIGNAL_KINDS = [
  { key: "new_ceo", label: "New CEO" },
  { key: "capital_increase", label: "Capital increase" },
  { key: "accounts", label: "Financials" },
  { key: "hiring", label: "Hiring" },
] as const

export type SignalKind = (typeof SIGNAL_KINDS)[number]["key"]
export type SignalScope = "mine" | "marked"

export const SIGNAL_DAYS = [7, 30, 90, 365] as const

export const isSignalKind = (k: string): k is SignalKind =>
  SIGNAL_KINDS.some((x) => x.key === k)

export const signalKindLabel = (k: string) =>
  SIGNAL_KINDS.find((x) => x.key === k)?.label ?? k

/** What a view or a saved signal is made of. */
export type SignalQuery = {
  scope: SignalScope
  /** Empty: all kinds. */
  kinds: SignalKind[]
  days: number
  /** The company search filters as URL params, only for "marked". */
  search: string
}

/** From the URL: ?vis=marked&type=new_ceo,accounts&dager=30&s=… */
export function parseSignalQuery(p: {
  vis?: string
  type?: string
  dager?: string
  s?: string
}): SignalQuery {
  const days = Number(p.dager)
  return {
    scope: p.vis === "marked" ? "marked" : "mine",
    kinds: (p.type ?? "").split(",").filter(isSignalKind),
    days: (SIGNAL_DAYS as readonly number[]).includes(days) ? days : 30,
    search: p.vis === "marked" ? (p.s ?? "") : "",
  }
}

export function signalQueryParams(q: SignalQuery) {
  const p = new URLSearchParams()
  if (q.scope === "marked") p.set("vis", "marked")
  if (q.kinds.length) p.set("type", q.kinds.join(","))
  if (q.days !== 30) p.set("dager", String(q.days))
  if (q.scope === "marked" && q.search) p.set("s", q.search)
  return p
}
