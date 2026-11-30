/*
 * Simulated sync of inbox, activity and enrichment.
 *
 * `SyncSource` is the interface a real backend should implement (SSE,
 * websocket or polling behind the same methods). The demo version here builds
 * content deterministically from the company id, and events arrive on a timer.
 *
 *   const off = sync.subscribe(companyId, (e) => …)
 *   sync.startInitialSync()       // first fetch, once per inbox
 *   await sync.syncNow(companyId) // "Sync now"; same promise if already running
 *   const stop = sync.enrich(jobs, (ids) => …) // finished cells, in arrival order
 *
 * Data and timing are separate from motion: the events say what arrived and when,
 * and the components decide how (or whether) it is shown.
 */

import { companies, teamFor, type Company } from "./companies"

/* ───────────── types ───────────── */

export type Email = {
  id: string
  companyId: string
  /** In from the company, or out from us. */
  direction: "inn" | "ut"
  from: string
  subject: string
  preview: string
  /** Epoch ms. */
  at: number
}

export type Activity = {
  id: string
  companyId: string
  who: string
  what: string
  at: number
}

export type InboxPhase = "frakoblet" | "første" | "synker" | "klar"

export type InboxStatus = {
  phase: InboxPhase
  /** Progress of the first fetch. */
  done: number
  total: number
  lastSyncedAt: number | null
}

export type SyncSnapshot = {
  inbox: InboxStatus
  emails: readonly Email[]
  activities: readonly Activity[]
}

export type SyncEvent =
  /** The inbox status changed (progress, syncing, done). */
  | { type: "inbox"; inbox: InboxStatus }
  /** The first fetch is done; `emails` is the whole list, newest first. */
  | { type: "initial"; emails: readonly Email[] }
  /** New emails on top, from background sync or "Sync now". */
  | {
      type: "emails"
      items: readonly Email[]
      reason: "bakgrunn" | "manuell"
    }
  | { type: "activities"; items: readonly Activity[] }

export type EnrichJob = { id: string; ms: number }

export interface SyncSource {
  snapshot(companyId: string): SyncSnapshot
  subscribe(companyId: string, onEvent: (e: SyncEvent) => void): () => void
  startInitialSync(): void
  syncNow(companyId: string): Promise<{ newEmails: number }>
  /**
   * Runs enrichment jobs. `onResults` gets the ids that finished, batched
   * per frame, in the order the jobs actually finish. Returns a stop function.
   */
  enrich(jobs: EnrichJob[], onResults: (ids: string[]) => void): () => void
}

/* ───────────── deterministic content ───────────── */

function seed(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const pick = <T>(list: readonly T[], n: number) => list[n % list.length] as T

const inn = [
  [
    "Re: Proposal 2027",
    "Thanks for the proposal. We've looked at the pricing and have a few questions about onboarding …",
  ],
  [
    "Question about licenses",
    "Hi! How many users are included in the base plan, and can we add more later?",
  ],
  [
    "Notes from Thursday's meeting",
    "Notes attached. Next step is a demo for the finance team.",
  ],
  [
    "Q1 budget",
    "The budget is approved, so we can go ahead with the pilot from January.",
  ],
  [
    "Re: Pilot agreement",
    "Our lawyers have read through the agreement. Two small changes in section 4.",
  ],
  [
    "Invoice and payment",
    "Could you send the invoice to finance@ instead? Thanks.",
  ],
  [
    "New contact person",
    "From Monday, Ingrid takes over procurement on our side.",
  ],
  ["Reference?", "Do you have a customer in the same industry we could talk to?"],
] as const

const ut = [
  [
    "Proposal 2027",
    "Hi! Here's the proposal we discussed, with three onboarding options.",
  ],
  [
    "Follow-up after the demo",
    "Thanks for today. Here's the link to the recording and the pricing overview.",
  ],
  ["Proposed meeting time", "Does Tuesday at 10 or Wednesday at 2 work?"],
  [
    "Draft agreement",
    "Attached is the draft pilot agreement. Let me know if anything should change.",
  ],
  [
    "Quick status",
    "We're on track with the setup and expect to be ready before Christmas.",
  ],
] as const

const MIN = 60_000
const DAY = 24 * 60 * MIN

function makeEmail(c: Company, n: number, at: number): Email {
  const h = seed(`${c.id}:${n}`)
  const team = teamFor(c)
  const out = h % 3 === 0
  const [subject, preview] = out ? pick(ut, h >>> 3) : pick(inn, h >>> 3)
  return {
    id: `${c.id}-e${n}`,
    companyId: c.id,
    direction: out ? "ut" : "inn",
    from: out ? c.eier : pick(team, h >>> 5).navn,
    subject,
    preview,
    at,
  }
}

// [system, text]: system events come from sources, not from a person.
const hendelser: [boolean, (c: Company, who: string) => string][] = [
  [false, (_c, who) => `${who} opened the email “Proposal 2027”`],
  [true, (c) => `Brreg: new chair registered for ${c.navn}`],
  [false, (_c, who) => `${who} replied to “Proposed meeting time”`],
  [true, (c) => `Proff: new financials for ${c.navn}`],
  [false, (_c, who) => `${who} clicked the link to the pricing overview`],
]

function makeActivity(c: Company, n: number, at: number): Activity {
  const h = seed(`${c.id}:a${n}`)
  const person = pick(teamFor(c), h).navn
  const [system, text] = pick(hendelser, h >>> 2)
  return {
    id: `${c.id}-a${n}`,
    companyId: c.id,
    who: system ? "System" : person,
    what: text(c, person),
    at,
  }
}

/** Initial activity before anything has synced: what the sheet showed before. */
function seedActivities(c: Company, now: number): Activity[] {
  return [
    { what: "added a note", who: c.eier, ago: DAY },
    { what: "sent email “Proposal 2027”", who: c.eier, ago: 4 * DAY },
    { what: `changed Stage to “${c.fase}”`, who: c.eier, ago: 14 * DAY },
    { what: "created the record", who: c.opprettetAv.navn, ago: 40 * DAY },
  ].map((a, i) => ({
    id: `${c.id}-s${i}`,
    companyId: c.id,
    who: a.who,
    what: a.what,
    at: now - a.ago,
  }))
}

/* ───────────── demo engine ───────────── */

type Feed = { emails: Email[]; activities: Activity[]; next: number }

const TOTAL = 1240
const raf = (fn: () => void) =>
  typeof requestAnimationFrame === "function"
    ? requestAnimationFrame(fn)
    : (setTimeout(fn, 16) as unknown as number)

export function createDemoSync({
  backgroundEvery = 12_000,
}: { backgroundEvery?: number } = {}): SyncSource & {
  /** Demo/test only: force one background event for a company. */
  tick(companyId: string, kind?: "e-post" | "aktivitet"): void
} {
  const byId = new Map(companies.map((c) => [c.id, c]))
  const feeds = new Map<string, Feed>()
  const listeners = new Map<string, Set<(e: SyncEvent) => void>>()
  const cache = new Map<string, SyncSnapshot>()
  let inbox: InboxStatus = {
    phase: "frakoblet",
    done: 0,
    total: TOTAL,
    lastSyncedAt: null,
  }
  let bg: ReturnType<typeof setInterval> | null = null
  let bgTurn = 0
  const pending = new Map<string, Promise<{ newEmails: number }>>()

  const companyOf = (id: string) =>
    byId.get(id) ?? byId.get(id.replace(/-\d+$/, ""))

  function feed(id: string): Feed {
    let f = feeds.get(id)
    if (!f) {
      const c = companyOf(id)
      f = {
        emails: [],
        activities: c ? seedActivities(c, Date.now()) : [],
        next: 0,
      }
      feeds.set(id, f)
    }
    return f
  }

  function emit(id: string, e: SyncEvent) {
    cache.delete(id)
    for (const fn of listeners.get(id) ?? []) fn(e)
  }

  function setInbox(patch: Partial<InboxStatus>) {
    inbox = { ...inbox, ...patch }
    cache.clear()
    for (const id of listeners.keys()) emit(id, { type: "inbox", inbox })
  }

  /** Fills the inbox for a company the first time it is read after connecting. */
  function backfill(id: string) {
    const f = feed(id)
    const c = companyOf(id)
    if (!c || f.emails.length || inbox.phase === "frakoblet") return
    const now = inbox.lastSyncedAt ?? Date.now()
    const count = 14 + (seed(id) % 12)
    let at = now - 25 * MIN
    for (let n = 0; n < count; n++) {
      f.emails.push(makeEmail(c, n, at))
      at -= (3 + (seed(`${id}${n}`) % 40)) * 60 * MIN
    }
    f.next = count
  }

  function addActivities(id: string, count: number): Activity[] {
    const c = companyOf(id)
    if (!c) return []
    const f = feed(id)
    const now = Date.now()
    const items = Array.from({ length: count }, (_, i) =>
      makeActivity(c, f.activities.length + i, now - i * 1000)
    )
    f.activities = [...items, ...f.activities]
    return items
  }

  function addEmails(id: string, count: number): Email[] {
    const c = companyOf(id)
    if (!c) return []
    const f = feed(id)
    backfill(id)
    const now = Date.now()
    const items = Array.from({ length: count }, (_, i) =>
      makeEmail(c, f.next + i, now - i * 7 * MIN)
    )
    f.next += count
    f.emails = [...items, ...f.emails]
    return items
  }

  function tick(id: string, kind?: "e-post" | "aktivitet") {
    // Mid-fetch, background sync waits for the next round.
    if (inbox.phase === "første" || inbox.phase === "synker") return
    const turn = bgTurn++
    const k =
      inbox.phase === "frakoblet"
        ? "aktivitet"
        : (kind ?? (turn % 3 === 2 ? "aktivitet" : "e-post"))
    if (k === "aktivitet") {
      const items = addActivities(id, 1)
      if (items.length) emit(id, { type: "activities", items })
      return
    }
    const items = addEmails(id, 1)
    if (!items.length) return
    emit(id, { type: "emails", items, reason: "bakgrunn" })
    setInbox({ lastSyncedAt: Date.now() })
  }

  function ensureBackground() {
    if (bg || !listeners.size) return
    bg = setInterval(() => {
      const ids = [...listeners.keys()]
      if (!ids.length) return
      tick(pick(ids, bgTurn))
    }, backgroundEvery)
  }

  return {
    snapshot(id) {
      let s = cache.get(id)
      if (!s) {
        if (inbox.phase === "klar" || inbox.phase === "synker") backfill(id)
        const f = feed(id)
        s = { inbox, emails: f.emails, activities: f.activities }
        cache.set(id, s)
      }
      return s
    },

    subscribe(id, onEvent) {
      let set = listeners.get(id)
      if (!set) listeners.set(id, (set = new Set()))
      set.add(onEvent)
      ensureBackground()
      return () => {
        set.delete(onEvent)
        if (!set.size) listeners.delete(id)
        if (!listeners.size && bg) {
          clearInterval(bg)
          bg = null
        }
      }
    },

    startInitialSync() {
      if (inbox.phase !== "frakoblet") return
      setInbox({ phase: "første", done: 0 })
      // Uneven pace, like a real fetch: big pages first, then fewer.
      let step = 0
      const next = () => {
        step++
        const chunk = 40 + (seed(`p${step}`) % 90)
        const done = Math.min(TOTAL, inbox.done + chunk)
        if (done < TOTAL) {
          setInbox({ done })
          setTimeout(next, 70 + (seed(`t${step}`) % 90))
          return
        }
        inbox = {
          ...inbox,
          phase: "klar",
          done: TOTAL,
          lastSyncedAt: Date.now(),
        }
        cache.clear()
        for (const id of listeners.keys()) {
          backfill(id)
          emit(id, { type: "initial", emails: feed(id).emails })
          emit(id, { type: "inbox", inbox })
        }
      }
      setTimeout(next, 120)
    },

    syncNow(id) {
      const running = pending.get(id)
      if (running) return running
      if (inbox.phase !== "klar") return Promise.resolve({ newEmails: 0 })
      setInbox({ phase: "synker" })
      const count = 3 + (seed(`${id}:${feed(id).next}`) % 12)
      const p = new Promise<{ newEmails: number }>((resolve) => {
        setTimeout(
          () => {
            pending.delete(id)
            const items = addEmails(id, count)
            emit(id, { type: "emails", items, reason: "manuell" })
            setInbox({ phase: "klar", lastSyncedAt: Date.now() })
            resolve({ newEmails: items.length })
          },
          1100 + (seed(id) % 700)
        )
      })
      pending.set(id, p)
      return p
    },

    enrich(jobs, onResults) {
      let stopped = false
      let batch: string[] = []
      let frame = false
      const timers = jobs.map((j) =>
        setTimeout(() => {
          if (stopped) return
          batch.push(j.id)
          if (frame) return
          frame = true
          raf(() => {
            frame = false
            const ids = batch
            batch = []
            if (!stopped && ids.length) onResults(ids)
          })
        }, j.ms)
      )
      return () => {
        stopped = true
        for (const t of timers) clearTimeout(t)
      }
    },

    tick,
  }
}

/** Shared demo engine for the app. Swap for a real SyncSource when a backend exists. */
export const sync = createDemoSync()
