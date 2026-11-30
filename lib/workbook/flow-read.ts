/*
 * "Runs itself" from a sentence: "When an accounting firm in Bodø gets a new
 * CEO, find the email and send to HubSpot" becomes a plan with what the
 * table can actually have:
 *
 * - source: a saved signal (the kinds in lib/signals/kinds.ts) with the filters
 *   from company search as a query string, the way saved_signal.search stores them;
 * - steps: enrichment and action columns with "Run on new rows";
 * - condition: at most one "Only run if" per step (lib/workbook/run-if.ts).
 *
 * What the sentence asks for that doesn't exist goes in `notes`, and what wasn't
 * understood goes in `ignored`. Unknown words never become a free-text search.
 *
 * Rules, not a language model. The sentence is split into words and compared word
 * by word, because \b in regular expressions doesn't know æ, ø and å. Which
 * companies it applies to is read by the same interpreter as company search
 * (lib/search/interpret.ts). The word lists are Norwegian, like the product.
 * Pure function, shared by client and server. The server checks the plan again
 * with parseFlowPlan before doing anything.
 */

import {
  describeFilters,
  filtersToSearch,
  parseFilters,
  type CompanyFilters,
} from "@/lib/search/filters"
import { interpret } from "@/lib/search/interpret"
import {
  isSignalKind,
  SIGNAL_DAYS,
  signalKindLabel,
  type SignalKind,
} from "@/lib/signals/kinds"

import { crmProviderOf } from "./crm-column"
import { isRunIf, type RunIf } from "./run-if"

/* ───────────── the steps a plan can have ───────────── */

/**
 * The columns a flow can turn on, in the order they're added to the table. The
 * keys are the same as in capabilityOf (lib/credits/catalog.ts) and crmKey
 * (lib/workbook/crm-column.ts). `kind` and `provider` are what addColumn gets.
 *
 * Not included: "Website contact" (runs one row at a time), "Custom prompt"
 * (needs text the user writes), Industry and Employees (come with the row
 * from the signal), and CRMs without a connector (only HubSpot exists).
 */
export const FLOW_STEPS = [
  {
    key: "leder",
    label: "CEO",
    kind: "enrichment",
    provider: "Brreg",
  },
  {
    key: "styreleder",
    label: "Chair",
    kind: "enrichment",
    provider: "Brreg",
  },
  { key: "roller", label: "Roles", kind: "enrichment", provider: "Brreg" },
  {
    key: "omsetning",
    label: "Revenue",
    kind: "enrichment",
    provider: "Regnskap",
  },
  {
    key: "resultat",
    label: "Profit",
    kind: "enrichment",
    provider: "Regnskap",
  },
  { key: "epost", label: "Email", kind: "enrichment", provider: "waterfall" },
  { key: "telefon", label: "Phone", kind: "enrichment", provider: "Proff" },
  { key: "mobil", label: "Mobile", kind: "enrichment", provider: "Proff" },
  {
    key: "linkedin",
    label: "LinkedIn",
    kind: "enrichment",
    provider: "LinkedIn",
  },
  {
    key: "oppsummer",
    label: "Summarize website",
    kind: "prompt",
    provider: "Prompt",
  },
  {
    key: "passer",
    label: "Good fit?",
    kind: "prompt",
    provider: "Prompt",
  },
  {
    key: "crm-hubspot",
    label: "Send to HubSpot",
    kind: "enrichment",
    provider: null,
  },
] as const satisfies readonly {
  key: string
  label: string
  kind: "enrichment" | "prompt"
  provider: string | null
}[]

export type FlowStepKey = (typeof FLOW_STEPS)[number]["key"]

export const isFlowStepKey = (k: unknown): k is FlowStepKey =>
  FLOW_STEPS.some((s) => s.key === k)

export const flowStepOf = (k: FlowStepKey) =>
  FLOW_STEPS.find((s) => s.key === k)!

/* ───────────── the plan ───────────── */

export type FlowPlanStep = {
  /** The column's key in the table. */
  key: FlowStepKey
  label: string
  /** "Only run if": at most one condition, on another column. */
  runIf: RunIf | null
}

export type FlowPlan = {
  /** The name the saved signal gets. */
  name: string
  /** The events that add new companies to the table. Empty: no source. */
  kinds: SignalKind[]
  /** Which companies: the filters as a query string (saved_signal.search). */
  search: string
  /** How far back the signal fills the table when it's connected. */
  days: (typeof SIGNAL_DAYS)[number]
  /** Bell notification when the signal finds something. */
  notify: boolean
  /** The columns that should run by themselves, in table order. */
  steps: FlowPlanStep[]
  /** What the sentence asked for that Signalt can't do, with a short explanation. */
  notes: string[]
  /** What was added without the sentence saying so, with the reason. */
  added: string[]
  /** The words that weren't understood. */
  ignored: string
}

export const EMPTY_PLAN: FlowPlan = {
  name: "",
  kinds: [],
  search: "",
  days: 30,
  notify: false,
  steps: [],
  notes: [],
  added: [],
  ignored: "",
}

/** No source and no steps: nothing to set up. */
export const isEmptyPlan = (p: FlowPlan) =>
  !p.kinds.length && !p.search && !p.steps.length

/**
 * The plan's steps that send rows out of Signalt (to a CRM). They must be
 * confirmed before they're turned on, because they run without anyone looking at the rows.
 */
export function sendsOut(plan: FlowPlan): FlowPlanStep[] {
  return plan.steps.filter((s) => crmProviderOf(s.key) !== null)
}

const OP_TEXT: Record<RunIf["operator"], string> = {
  contains: "contains",
  notContains: "doesn't contain",
  is: "is",
  isNot: "is not",
  gt: "greater than",
  lt: "less than",
  eq: "equals",
  empty: "is empty",
  notEmpty: "is not empty",
  isTrue: "is true",
  isFalse: "is false",
}
const VALUELESS = new Set(["empty", "notEmpty", "isTrue", "isFalse"])

/** "Email is not empty", "Good fit? contains Yes". */
export function conditionText(
  r: RunIf,
  labelOf: (key: string) => string = (k) =>
    isFlowStepKey(k) ? flowStepOf(k).label : k
) {
  const name = labelOf(r.column)
  return VALUELESS.has(r.operator)
    ? `${name} ${OP_TEXT[r.operator]}`
    : `${name} ${OP_TEXT[r.operator]} ${r.value}`
}

/** "A", "A and B", "A, B and C". */
const listOf = (xs: string[]) =>
  xs.length < 2
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`

/** "New CEO · Legal and accounting in Bodø". */
export function planName(kinds: readonly SignalKind[], search: string) {
  const who = describeFilters(filtersOf(search))
  const what = listOf(kinds.map(signalKindLabel))
  if (!what) return clip(who)
  // The filters with nothing set describe as the bare default ("Companies").
  const none = describeFilters(filtersOf(""))
  return clip(who === none ? what : `${what} · ${who}`)
}

/** At most 80 characters, cut between words. */
function clip(s: string, max = 80) {
  if (s.length <= max) return s
  const cut = s.slice(0, max + 1)
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,·]+$/, "")
}

const filtersOf = (search: string): CompanyFilters =>
  parseFilters(Object.fromEntries(new URLSearchParams(search)))

/** The filters without free text and without the signal filter: that's what the signal itself is. */
const cleanSearch = (f: CompanyFilters) =>
  filtersToSearch({ ...f, q: "", signal: [] })

/* ───────────── checking a plan from the client ───────────── */

/**
 * The plan as the server accepts it, or null. The search is read and written
 * again, so only known filters come along, and never free text.
 */
export function parseFlowPlan(v: unknown): FlowPlan | null {
  if (!v || typeof v !== "object") return null
  const p = v as Record<string, unknown>
  if (typeof p.name !== "string" || typeof p.search !== "string") return null
  if (typeof p.notify !== "boolean") return null
  if (!Array.isArray(p.kinds) || !Array.isArray(p.steps)) return null
  if (p.search.length > 2000 || p.steps.length > FLOW_STEPS.length) return null
  if (!(SIGNAL_DAYS as readonly unknown[]).includes(p.days)) return null
  if (!p.kinds.every((k) => typeof k === "string" && isSignalKind(k)))
    return null
  const steps: FlowPlanStep[] = []
  for (const s of p.steps as unknown[]) {
    const step = s as Partial<FlowPlanStep> | null
    if (!step || !isFlowStepKey(step.key)) return null
    if (steps.some((x) => x.key === step.key)) return null
    const runIf = step.runIf ?? null
    if (runIf !== null && (!isRunIf(runIf) || runIf.column === step.key))
      return null
    steps.push({
      key: step.key,
      label: flowStepOf(step.key).label,
      runIf: runIf && {
        column: runIf.column,
        operator: runIf.operator,
        value: runIf.value.trim(),
      },
    })
  }
  const kinds = [...new Set(p.kinds as SignalKind[])]
  const search = cleanSearch(filtersOf(p.search))
  const name = p.name.trim().slice(0, 80) || planName(kinds, search)
  return {
    name,
    kinds,
    search,
    days: p.days as FlowPlan["days"],
    notify: p.notify,
    // The steps in catalog order, the way the columns are added.
    steps: FLOW_STEPS.flatMap((c) => steps.filter((s) => s.key === c.key)),
    notes: [],
    added: [],
    ignored: "",
  }
}

/* ───────────── word by word ───────────── */

/**
 * A pattern is words separated by spaces. "a|b" is one of the words, and a
 * trailing "?" means the word is optional: "får|fått? ny|nye daglig? leder|lederen".
 * Words are compared whole, so "regnskap" doesn't match "regnskapsbyrå".
 */
type Slot = { words: Set<string>; optional: boolean }

const compile = (pattern: string): Slot[] =>
  pattern.split(" ").map((s) => ({
    words: new Set(s.replace(/\?$/, "").split("|")),
    optional: s.endsWith("?"),
  }))

/** Words from the sentence. A comma is its own word, because it separates clauses. */
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/[«»"“”()[\]]/g, " ")
    .replace(/,(\s|$)/g, " , ")
    .replace(/[.!?;:](\s|$)/g, " ")
    .split(/\s+/)
    .filter(Boolean)
}

class Words {
  readonly used: boolean[]
  constructor(readonly w: string[]) {
    this.used = w.map(() => false)
  }

  /** The end of the match starting at `i`, or -1. */
  private at(slots: Slot[], i: number, s = 0): number {
    if (s === slots.length) return i
    const slot = slots[s]!
    const word = this.w[i]
    if (word !== undefined && !this.used[i] && slot.words.has(word)) {
      const end = this.at(slots, i + 1, s + 1)
      if (end >= 0) return end
    }
    return slot.optional ? this.at(slots, i, s + 1) : -1
  }

  /** All non-overlapping matches, from the left. */
  find(
    pattern: string,
    ok: (start: number, end: number) => boolean = () => true,
    from = 0,
    to = this.w.length
  ): [number, number][] {
    const slots = compile(pattern)
    const out: [number, number][] = []
    for (let i = from; i < to; i++) {
      const end = this.at(slots, i)
      if (end > i && end <= to && ok(i, end)) {
        out.push([i, end])
        i = end - 1
      }
    }
    return out
  }

  take(start: number, end: number) {
    for (let i = start; i < end; i++) this.used[i] = true
  }

  /** Finds and consumes. Returns the start of each match. */
  takeAll(
    patterns: readonly string[],
    ok?: (start: number, end: number) => boolean
  ): number[] {
    const at: number[] = []
    for (const p of patterns)
      for (const [s, e] of this.find(p, ok)) {
        this.take(s, e)
        at.push(s)
      }
    return at
  }

  /** The words that are left. */
  rest(): string[] {
    return this.w.filter((_, i) => !this.used[i])
  }
}

/* ───────────── word lists ───────────── */

/** The events that start the flow. */
const SIGNAL_WORDS: [SignalKind, string[]][] = [
  [
    "new_ceo",
    [
      "får|fått|har|bytter|med|skifter? ny|nye daglig|daglige? leder|ledere|lederen|sjef|ceo|direktør",
      "bytter|skifter|byttet|skiftet daglig? leder|lederen|sjef",
      "lederskifte|lederbytte|lederskifter",
    ],
  ],
  [
    "capital_increase",
    [
      "kapitalforhøyelse|kapitalforhøyelser|kapitalforhøyelsen|emisjon|emisjoner|emisjonen|funding",
      "henter|hentet|får|fått|har inn? ny? kapital|penger",
    ],
  ],
  [
    "accounts",
    [
      "leverer|levert|leverte|sender|får nytt? regnskap|regnskapet|årsregnskap|årsregnskapet",
      "nytt|nye årsregnskap|regnskap",
      "regnskapet kommer",
      "regnskap med tydelig? endring|endringer",
      "som? vokser|vokste",
    ],
  ],
  [
    "hiring",
    [
      "ansetter|rekrutterer|ansettelser",
      "lyser ut stillinger|stilling|jobber?",
      "stillingsannonse|stillingsannonser|stillingsutlysning|stillingsutlysninger",
      "ledige stillinger",
      "søker etter? folk|ansatte|selgere|medarbeidere",
    ],
  ],
]

/**
 * The words for each step. Tried in this order, so "styreleder" (chair) and
 * "daglig leder" (CEO) are taken before "leder".
 */
const STEP_WORDS: [FlowStepKey, string[]][] = [
  ["styreleder", ["styreleder|styrelederen"]],
  ["roller", ["roller|rollene|styret|styremedlemmer|styremedlemmene"]],
  [
    "leder",
    [
      "navnet på daglig? leder|lederen",
      "daglig leder|lederen",
      "leder|lederen|kontaktperson|kontaktpersonen|beslutningstaker|beslutningstakeren",
    ],
  ],
  [
    "omsetning",
    [
      "omsetning|omsetningen|regnskap|regnskapet|regnskapstall|regnskapstallene|nøkkeltall|nøkkeltallene|driftsinntekter",
    ],
  ],
  ["resultat", ["resultat|resultatet|driftsresultat|driftsresultatet"]],
  [
    "epost",
    [
      "e-post|e-posten|epost|eposten|e-postadresse|e-postadressen|e-postadresser|mail|mailen|mailadresse|mailadressen|e-mail",
    ],
  ],
  ["mobil", ["mobil|mobilen|mobilnummer|mobilnummeret|mobiltelefon"]],
  [
    "telefon",
    ["telefon|telefonen|telefonnummer|telefonnummeret|tlf|nummeret|nummer"],
  ],
  [
    "linkedin",
    ["linkedin|linkedin-profil|linkedin-profilen|linkedin-profilene"],
  ],
  [
    "oppsummer",
    [
      "oppsummer|oppsummere|oppsummering|oppsummeringen av? nettsiden|nettside|hjemmesiden?",
    ],
  ],
  [
    "passer",
    [
      "passer for? oss|meg?",
      "vurder|vurdere|vurderer|kvalifiser|kvalifisere|kvalifiserer|icp|relevant|relevante",
    ],
  ],
  ["crm-hubspot", ["hubspot|hubspot-en|crm|crm-et|crmet|crmen"]],
]

/** What the sentence can ask for that Signalt can't do, with the explanation. */
const CANNOT: [string[], string][] = [
  [
    [
      "send|sende|sender ut? en|ei|et? e-post|e-poster|epost|eposter|mail|mailer|e-mail|nyhetsbrev til daglig leder",
      "send|sende|sender ut? en|ei|et? e-post|e-poster|epost|eposter|mail|mailer|e-mail|nyhetsbrev til? dem|ham|henne|lederen|kontaktpersonen|selskapet|selskapene|kunden|kundene?",
      "skriv|skrive|lag|lage en|ei? e-post|epost|mail",
    ],
    "Signalt doesn't send email. The flow can find the address and send it to HubSpot.",
  ],
  [
    ["varsle|varsel|melding|beskjed? meg|oss|fra? i|på? slack|slacken"],
    "Signalt can't notify in Slack yet. Bell notifications work.",
  ],
  [
    ["varsle|varsel|melding|beskjed? meg|oss|fra? i|på? teams"],
    "Signalt can't notify in Teams yet. Bell notifications work.",
  ],
  [["sms|sms-er|tekstmelding|tekstmeldinger"], "Signalt doesn't send texts."],
  [["ring|ringe|ringer dem|lederen|selskapet?"], "Signalt doesn't make calls."],
  [
    [
      "legg|legge inn? i? sekvens|sekvensen|sekvenser|outreach|lemlist|apollo",
      "sekvens|sekvensen|outreach|lemlist|apollo",
    ],
    "Signalt doesn't add companies to sequences.",
  ],
  [
    ["pipedrive|pipedriven"],
    "Signalt can't send to Pipedrive yet. Only HubSpot.",
  ],
  [["salesforce"], "Signalt can't send to Salesforce yet. Only HubSpot."],
  [
    ["superoffice"],
    "Signalt can't send to SuperOffice yet. Only HubSpot.",
  ],
  [
    ["dynamics 365?"],
    "Signalt can't send to Dynamics 365 yet. Only HubSpot.",
  ],
  [
    [
      "og? spør|spørre|spørr meg|oss? først?",
      "etter? godkjenn|godkjenne|godkjenning|godkjenner",
    ],
    "Signalt can't ask before a step runs. Steps run by themselves within the weekly cap.",
  ],
  [
    [
      "vent|vente|venter en|ei|et|1|2|3|4|5|6|7|noen? dag|dager|uke|uker|time|timer?",
    ],
    "Signalt can't wait before a step. Steps run when the row comes in.",
  ],
  [
    [
      "kontakt|kontaktinfo|kontaktinformasjon|kontaktdata fra|på nettsiden|nettside|hjemmesiden",
    ],
    "Website contact runs one row at a time and can't run by itself.",
  ],
  [
    ["egen|egendefinert prompt", "prompt|prompten"],
    "A custom prompt is written in the table. Add it there.",
  ],
]

/** Bell notification: the saved signal's `notify`. */
const NOTIFY_WORDS = [
  "varsle|varsler|varsel|varsling meg|oss?",
  "si|gi meg? fra|beskjed",
  "i? bjella|bjellen",
]

/** Words that only tie the sentence together, and that company search doesn't know. */
const FILLER = new Set(
  `, når hver gang hvis dersom så deretter etterpå slutt finn finne finner hent
  hente henter send sende sender legg legge sjekk sjekke den det dem inn skal
  vil jeg vi at om ønsker å ha ut da bare kun gjerne også ny nye rad rader
  tabell tabellen automatisk dette disse deres dens dets`.split(/\s+/)
)

const CRM_WORDS = new Set(["hubspot", "hubspot-en", "crm", "crm-et", "crmet"])
const COMPARE = new Set([
  "over",
  "under",
  "mellom",
  "minst",
  "maks",
  "mer",
  "mindre",
  "fra",
  "på",
])

/* ───────────── conditions ───────────── */

/** Words that end an "if" clause. */
const CLAUSE_END = new Set([
  ",",
  "og",
  "så",
  "deretter",
  "send",
  "finn",
  "hent",
  "legg",
])

type Condition = {
  /** Where the clause starts in the sentence. */
  at: number
  /** The column the condition looks at. */
  ref: FlowStepKey
  runIf: Omit<RunIf, "column">
  /** The clause as written, for `ignored` if it finds no step. */
  text: string
}

/** Reads "e-post ikke er tom", "den passer", "omsetning over 10". */
function conditionIn(
  w: Words,
  from: number,
  to: number
): Omit<Condition, "text"> | null {
  const words = w.w.slice(from, to)
  const has = (...xs: string[]) => words.some((x) => xs.includes(x))
  const not = has("ikke", "ingen")

  if (has("passer", "relevant", "relevante"))
    return {
      at: from,
      ref: "passer",
      runIf: { operator: not ? "notContains" : "contains", value: "Yes" },
    }

  let ref: FlowStepKey | null = null
  for (const [key, patterns] of STEP_WORDS) {
    if (key === "passer" || key === "crm-hubspot") continue
    if (patterns.some((p) => w.find(p, undefined, from, to).length)) {
      ref = key
      break
    }
  }
  if (!ref) return null

  if (ref === "omsetning" || ref === "resultat") {
    const i = words.findIndex((x) =>
      ["over", "større", "mer", "under", "mindre"].includes(x)
    )
    const n = words.slice(i + 1).find((x) => /^-?\d+([.,]\d+)?$/.test(x))
    if (i >= 0 && n)
      return {
        at: from,
        ref,
        runIf: {
          operator: ["over", "større", "mer"].includes(words[i]!) ? "gt" : "lt",
          value: n.replace(",", "."),
        },
      }
  }
  if (has("tom", "tomt", "mangler", "blank"))
    return {
      at: from,
      ref,
      runIf: { operator: not ? "notEmpty" : "empty", value: "" },
    }
  if (has("finnes", "funnet", "treff", "verdi", "fylt", "har"))
    return {
      at: from,
      ref,
      runIf: { operator: not ? "empty" : "notEmpty", value: "" },
    }
  return null
}

/* ───────────── the interpreter ───────────── */

export function readFlow(text: string): FlowPlan {
  const w = new Words(wordsOf(text.slice(0, 1000)))
  const notes: string[] = []
  const note = (n: string) => {
    if (!notes.includes(n)) notes.push(n)
  }
  const added: string[] = []
  const ignored: string[] = []
  const ONE_CONDITION =
    "A step can only have one condition. The first one is used."

  // What Signalt can't do, first: "send an email" isn't the Email step.
  for (const [patterns, why] of CANNOT) {
    // "send email to HubSpot" means sending the field, not an email.
    const hits = w.takeAll(patterns, (start, end) => {
      for (let k = start; k <= end; k++)
        if (
          ["til", "i", "inn"].includes(w.w[k]!) &&
          CRM_WORDS.has(w.w[k + 1] ?? "")
        )
          return false
      return true
    })
    if (hits.length) note(why)
  }

  // What starts the flow.
  const kinds = new Set<SignalKind>()
  for (const [kind, patterns] of SIGNAL_WORDS)
    if (w.takeAll(patterns).length) kinds.add(kind)

  // "only if …": the clause is read before the steps, so its words don't become steps.
  const conditions: Condition[] = []
  for (let i = 0; i < w.w.length; i++) {
    if (w.used[i] || (w.w[i] !== "hvis" && w.w[i] !== "dersom")) continue
    const start = ["bare", "kun"].includes(w.w[i - 1] ?? "") ? i - 1 : i
    let end = i + 1
    while (end < w.w.length && !CLAUSE_END.has(w.w[end]!)) end++
    const clause = w.w.slice(start, end).join(" ")
    const cond = conditionIn(w, i + 1, end)
    if (cond) conditions.push({ ...cond, at: start, text: clause })
    else ignored.push(clause)
    w.take(start, end)
    // "… and phone exists": another clause in the same condition.
    if (w.w[end] === "og" || w.w[end] === "eller") {
      let more = end + 1
      while (more < w.w.length && !CLAUSE_END.has(w.w[more]!)) more++
      if (conditionIn(w, end + 1, more)) {
        note(ONE_CONDITION)
        w.take(end, more)
      }
    }
    i = end - 1
  }

  // The steps, with where in the sentence they were.
  const at = new Map<FlowStepKey, number>()
  for (const [key, patterns] of STEP_WORDS) {
    const hits = w.takeAll(patterns, (start, end) => {
      const before = w.w[start - 1] ?? ""
      const after = w.w[end] ?? ""
      // "omsetning over 20 mnok", "positivt resultat" and "med telefon" are
      // company search filters, not steps.
      if ((key === "omsetning" || key === "resultat") && COMPARE.has(after))
        return false
      if (key === "resultat" && before.startsWith("positiv")) return false
      if (key === "telefon" && (before === "har" || before === "med"))
        return false
      return true
    })
    if (hits.length) at.set(key, Math.min(...hits))
  }
  if (w.w.some((x) => x.startsWith("crm")) && at.has("crm-hubspot"))
    added.push("Read CRM as HubSpot, the only CRM Signalt sends to.")

  const notify =
    w.takeAll(NOTIFY_WORDS).length > 0 &&
    !notes.some((n) => n.includes("Slack") || n.includes("Teams"))

  // The condition belongs to the step right before "if", otherwise the first one after.
  const runIf = new Map<FlowStepKey, RunIf>()
  for (const c of conditions) {
    // eslint-disable-next-line unicorn/no-array-sort -- a copy; lib is pre-ES2023
    const order = [...at].sort((a, b) => a[1] - b[1])
    let target: FlowStepKey | undefined
    for (const [k, i] of order) if (i < c.at && k !== c.ref) target = k
    target ??= order.find(([k, i]) => i > c.at && k !== c.ref)?.[0]
    if (!target) {
      ignored.push(c.text)
      continue
    }
    if (runIf.has(target)) {
      note(ONE_CONDITION)
      continue
    }
    runIf.set(target, { column: c.ref, ...c.runIf })
    if (!at.has(c.ref)) {
      at.set(c.ref, c.at)
      added.push(
        `Added ${flowStepOf(c.ref).label}, because ${flowStepOf(target).label} waits for it.`
      )
    }
  }

  // Nothing goes to HubSpot without something to send: wait for what was fetched.
  if (at.has("crm-hubspot") && !runIf.has("crm-hubspot")) {
    const gate: RunIf | null = at.has("passer")
      ? { column: "passer", operator: "contains", value: "Yes" }
      : at.has("epost")
        ? { column: "epost", operator: "notEmpty", value: "" }
        : null
    if (gate) {
      runIf.set("crm-hubspot", gate)
      added.push(`Condition on Send to HubSpot: ${conditionText(gate)}.`)
    }
  }

  // The rest is which companies it applies to: same interpreter as company search.
  const rest = w.rest().filter((x) => !FILLER.has(x))
  const who = interpret(rest.join(" "))
  // Signal filters from the interpreter are events: they start the flow.
  for (const s of who.filters.signal)
    kinds.add(s === "annual_accounts" ? "accounts" : s)
  // The company search interpreter puts unknown words in the free-text search. Here
  // they're not understood: a flow shouldn't start on a random word.
  ignored.push(who.ignored, who.filters.q)

  const search = cleanSearch(who.filters)
  const kindList = SIGNAL_KIND_ORDER.filter((k) => kinds.has(k))
  const steps: FlowPlanStep[] = FLOW_STEPS.filter((s) => at.has(s.key)).map(
    (s) => ({ key: s.key, label: s.label, runIf: runIf.get(s.key) ?? null })
  )
  const plan: FlowPlan = {
    name: "",
    kinds: kindList,
    search,
    days: 30,
    notify,
    steps,
    notes,
    added,
    ignored: ignored.filter(Boolean).join(" ").replace(/\s+/g, " ").trim(),
  }
  if (isEmptyPlan(plan)) return { ...EMPTY_PLAN, notes, ignored: plan.ignored }
  return { ...plan, name: planName(kindList, search) }
}

const SIGNAL_KIND_ORDER: SignalKind[] = [
  "new_ceo",
  "capital_increase",
  "accounts",
  "hiring",
]
