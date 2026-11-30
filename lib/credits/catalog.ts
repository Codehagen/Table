/*
 * Shared by client and server: what each column fetches, and how a source's
 * display name becomes an id in the price list. The prices themselves live in
 * provider_price and are only read on the server.
 */

/** Monthly quota in the plan. Fixed numbers until plans and billing exist. */
export const PLAN_QUOTA = 3000

/**
 * Credits a new workspace gets on sign-up, so email, phone and financials
 * can be tried right away. Register data (basics, roles) is free anyway.
 * A company domain gets them once; free email gets fewer, because such
 * accounts are easy to create in bulk. See docs/priser-vs-clay.md.
 */
export const STARTER_CREDITS = 200
export const STARTER_CREDITS_FREE_MAIL = 50
export const STARTER_NOTE = "Starter credits"

/** Email domains anyone can sign up on. Lowercase. */
export const FREE_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "outlook.no",
  "hotmail.com",
  "hotmail.no",
  "live.com",
  "live.no",
  "msn.com",
  "yahoo.com",
  "yahoo.no",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "gmx.com",
  "gmx.net",
  "mail.com",
  "zoho.com",
  "yandex.com",
  "online.no",
  "frisurf.no",
  "start.no",
  "c2i.net",
])

/**
 * The starter credits a new user gets, based on their email. `domain` is empty
 * for free email: no per-domain limit applies then, but they get fewer.
 *
 *   starterFor("kari@firma.no")  // { domain: "firma.no", credits: 200 }
 *   starterFor("kari@gmail.com") // { domain: null, credits: 50 }
 */
export function starterFor(email: string): {
  domain: string | null
  credits: number
} {
  const domain = email.trim().toLowerCase().split("@").pop() ?? ""
  if (!domain || !domain.includes(".") || FREE_MAIL_DOMAINS.has(domain))
    return { domain: null, credits: STARTER_CREDITS_FREE_MAIL }
  return { domain, credits: STARTER_CREDITS }
}

/** Workbook column key → capability in the price list. */
export const capabilityOf: Record<string, string> = {
  bransje: "company",
  ansatte: "company",
  leder: "roles",
  styreleder: "roles",
  roller: "roles",
  omsetning: "financials",
  resultat: "financials",
  epost: "email",
  nettside: "email",
  telefon: "phone",
  mobil: "mobile",
  linkedin: "linkedin",
  passer: "prompt",
  prompt: "prompt",
  oppsummer: "prompt",
}

/** Columns fetched from Bedrifty or Brreg, not from the simulation. */
export const REGISTER_COLUMNS = [
  "bransje",
  "ansatte",
  "leder",
  "styreleder",
  "roller",
  "omsetning",
  "resultat",
] as const

export type RegisterColumn = (typeof REGISTER_COLUMNS)[number]

export function isRegisterColumn(key: string): key is RegisterColumn {
  return (REGISTER_COLUMNS as readonly string[]).includes(key)
}

/** "Hunter-lignende" → "hunter", "LinkedIn" → "linkedin". */
export const providerId = (label: string) =>
  label.toLowerCase().split(/[\s-]/)[0] ?? label.toLowerCase()

export type TraceStep = {
  source: string
  result: "hit" | "miss" | "skipped"
  ms: number
  credits: number
  /** Bedrifty's requestId, when the call failed or we want to trace it. */
  requestId?: string
}

export type CellOutcome = {
  /** The source that answered, or was tried last. The price is looked up by it. */
  source?: string | null
  /**
   * The page URL the value came from. Saved as the cell's source when present,
   * so the trace points to the page and not just the provider.
   */
  pageUrl?: string | null
  /**
   * false when the cell has a value that should not be charged. Website only
   * charges when an email was found; phone and name are saved free of charge.
   */
  charge?: boolean
  status: "ok" | "none" | "err"
  /** The row the cell belongs to. With it, the cell is saved together with the charge. */
  rowId?: string
  value?: string | null
  ms?: number | null
  trace?: TraceStep[] | null
}

export type CreditState = {
  /** Ledger balance: what has actually been charged. */
  balance: number
  /** Held for runs in progress, not spent yet. */
  held: number
  /** What a new run can reserve. */
  available: number
  /** Everything granted or bought: what the ring in the top bar measures against. */
  granted: number
}

export type Price = {
  provider: string
  capability: string
  credits: number
  chargeOn: "hit" | "attempt"
}

/** Worst-case price per row for a capability: the most expensive source. */
export const unitPrice = (prices: readonly Price[]) =>
  prices.length ? Math.max(...prices.map((p) => p.credits)) : 0

/**
 * What one result costs. Used by the server when it charges, and by the
 * client to show the price in the cell. The server is the source of truth.
 */
export function costOf(outcome: CellOutcome, prices: readonly Price[]) {
  if (outcome.charge === false) return 0
  const p =
    (outcome.source
      ? prices.find((x) => x.provider === providerId(outcome.source!))
      : undefined) ?? (prices.length === 1 ? prices[0] : undefined)
  if (!p) return 0
  if (p.chargeOn === "attempt") return p.credits
  return outcome.status === "ok" ? p.credits : 0
}
