"use client"

/*
 * Sync in the company sheet: Emails and Activity are filled from `sync` (lib/demo/sync).
 *
 * Motion, by how often it happens:
 *  - First fetch (rare, once): the newest email is the lead and arrives
 *    first (opacity + 6px, 220ms); the rest of the first page arrives together 60ms
 *    later as one group, with no per-row stagger. Older pages just appear.
 *  - Background sync (often): new rows are inserted at the top without sliding; just a
 *    background tint that fades over 600ms. If the user has scrolled down or has focus
 *    in the list, rows are held back behind "3 new ▴", so nothing moves.
 *  - Sync now (now and then): the icon spins while working and stops on a full
 *    turn; then a toast with "Show".
 *  - The status line only swaps text.
 *
 * Timestamps live in the data (when something arrived), not in the components, so a row
 * that remounts (tab switch, j/k, virtualization) continues where it was instead of
 * replaying. Reduced motion: everything shows at once.
 */

import {
  ArrowUp01Icon,
  Mail01Icon,
  RefreshIcon,
  SentIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from "@ui-sdk/react/progress"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react"

import { toast } from "@/components/app-shell/toasts"
import {
  sync,
  type Activity,
  type Email,
  type InboxStatus,
} from "@/lib/demo/sync"

import { Avatar, FreshTint } from "./cells"

/** How long the first page's entrance may run before it counts as done. */
const ENTER_MS = 300
const FIRST_PAGE = 10
const TINT_MS = 600

type Kind = "emails" | "activities"

type State = {
  id: string
  inbox: InboxStatus
  emails: readonly Email[]
  activities: readonly Activity[]
  /** Rows that have arrived but wait behind the "N new" pill. */
  held: Record<Kind, ReadonlySet<string>>
  /** When the tint for a row started. */
  fresh: ReadonlyMap<string, number>
  /** First fetch finished while this sheet showed the company: when, and which rows. */
  entrance: { at: number; ids: readonly string[] } | null
  now: number
}

const none: ReadonlySet<string> = new Set()

function init(id: string): State {
  const s = sync.snapshot(id)
  return {
    id,
    inbox: s.inbox,
    emails: s.emails,
    activities: s.activities,
    held: { emails: none, activities: none },
    fresh: new Map(),
    entrance: null,
    now: Date.now(),
  }
}

function withFresh(
  fresh: ReadonlyMap<string, number>,
  ids: readonly string[],
  at: number
) {
  const next = new Map<string, number>()
  for (const [k, t] of fresh) if (at - t < TINT_MS) next.set(k, t)
  for (const id of ids) next.set(id, at)
  return next
}

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

// One toast per run, even if "Sync now" is pressed from two places.
const inflight = new Set<string>()

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  // Development only: e2e tests and the demo can force events.
  ;(window as unknown as { signaltSync?: typeof sync }).signaltSync = sync
}

export function useCompanySync(companyId: string, name: string) {
  const [state, setState] = useState(() => init(companyId))
  let s = state
  // New company (j/k): start over from the snapshot, without animation.
  if (state.id !== companyId) {
    s = init(companyId)
    setState(s)
  }

  const lists = useRef<Record<Kind, HTMLElement | null>>({
    emails: null,
    activities: null,
  })
  const current = useRef<string | null>(companyId)

  useEffect(() => {
    const id = companyId
    current.current = id

    // Hold rows back? Only when inserting would move something the user is looking at.
    const shouldHold = (kind: Kind) => {
      const el = lists.current[kind]
      if (!el?.isConnected || el.getClientRects().length === 0) return false
      if (el.contains(document.activeElement)) return true
      const vp = el.closest(".sheet-viewport")
      return !!vp && vp.scrollTop > 4
    }

    const off = sync.subscribe(id, (e) => {
      const now = Date.now()
      if (e.type === "inbox") {
        setState((st) => (st.id === id ? { ...st, inbox: e.inbox, now } : st))
        return
      }
      if (e.type === "initial") {
        setState((st) =>
          st.id === id
            ? {
                ...st,
                emails: e.emails,
                entrance: {
                  at: now,
                  ids: e.emails.slice(0, FIRST_PAGE).map((x) => x.id),
                },
                now,
              }
            : st
        )
        return
      }
      const kind: Kind = e.type === "emails" ? "emails" : "activities"
      const hold = shouldHold(kind)
      const snap = sync.snapshot(id)
      const ids = e.items.map((x) => x.id)
      setState((st) => {
        if (st.id !== id) return st
        const next = {
          ...st,
          now,
          emails: snap.emails,
          activities: snap.activities,
        }
        if (hold)
          next.held = {
            ...st.held,
            [kind]: new Set([...st.held[kind], ...ids]),
          }
        else next.fresh = withFresh(st.fresh, ids, now)
        return next
      })
    })

    // What happened between the first render and the subscription (after the effect).
    queueMicrotask(() => {
      const snap = sync.snapshot(id)
      setState((st) =>
        st.id !== id ||
        (st.inbox === snap.inbox &&
          st.emails === snap.emails &&
          st.activities === snap.activities)
          ? st
          : { ...st, ...snap }
      )
    })

    // "Synced just now" turns into a time after a minute.
    const clock = setInterval(
      () => setState((st) => ({ ...st, now: Date.now() })),
      20_000
    )
    return () => {
      off()
      clearInterval(clock)
      current.current = null
    }
  }, [companyId])

  /** Show waiting rows (or `ids`), scroll to the top and give them the tint. */
  const reveal = useCallback((kind: Kind, ids?: readonly string[]) => {
    const at = Date.now()
    setState((st) => ({
      ...st,
      now: at,
      held: { ...st.held, [kind]: none },
      fresh: withFresh(st.fresh, ids ?? [...st.held[kind]], at),
    }))
    requestAnimationFrame(() => {
      const el = lists.current[kind]
      el?.closest(".sheet-viewport")?.scrollTo({
        top: 0,
        behavior: reducedMotion() ? "auto" : "smooth",
      })
      el?.focus({ preventScroll: true })
    })
  }, [])

  const syncNow = useCallback(
    async (onShow: (ids: string[]) => void) => {
      const id = companyId
      if (inflight.has(id)) return
      inflight.add(id)
      try {
        const { newEmails } = await sync.syncNow(id)
        const ids = sync
          .snapshot(id)
          .emails.slice(0, newEmails)
          .map((e) => e.id)
        const here = current.current === id
        toast(
          newEmails === 1
            ? "1 new email"
            : newEmails
              ? `${newEmails} new emails`
              : "No new emails",
          {
            id: `synk-${id}`,
            description: name,
            action:
              newEmails && here
                ? { label: "Show", onAction: () => onShow(ids) }
                : undefined,
          }
        )
      } finally {
        inflight.delete(id)
      }
    },
    [companyId, name]
  )

  const busy = s.inbox.phase === "første" || s.inbox.phase === "synker"
  return {
    ...s,
    busy,
    connected: s.inbox.phase !== "frakoblet" && s.inbox.phase !== "første",
    shownEmails: s.emails.filter((e) => !s.held.emails.has(e.id)),
    shownActivities: s.activities.filter((a) => !s.held.activities.has(a.id)),
    listRef: (kind: Kind) => (el: HTMLElement | null) => {
      lists.current[kind] = el
    },
    reveal,
    syncNow,
    connect: () => sync.startInitialSync(),
  }
}

export type CompanySync = ReturnType<typeof useCompanySync>

/* ───────────── text ───────────── */

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Oslo",
  hour: "2-digit",
  minute: "2-digit",
})
const dayMonth = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Oslo",
  day: "numeric",
  month: "short",
})
const nb = new Intl.NumberFormat("en-US")

export function statusText(inbox: InboxStatus, now: number) {
  if (inbox.phase === "første" || inbox.phase === "synker")
    return "Syncing…"
  if (!inbox.lastSyncedAt) return "Not synced"
  if (now - inbox.lastSyncedAt < 60_000) return "Synced just now"
  return `Last synced ${clock.format(inbox.lastSyncedAt)}`
}

function when(at: number, now: number) {
  const min = Math.round((now - at) / 60_000)
  if (min < 1) return "Now"
  if (min < 60) return `${min} min ago`
  const d = new Date(at)
  const today = new Date(now)
  if (d.toDateString() === today.toDateString()) return clock.format(d)
  const days = Math.round((now - at) / 86_400_000)
  if (days <= 1) return "Yesterday"
  if (days < 7) return `${days} days ago`
  return dayMonth.format(d)
}

/* ───────────── parts ───────────── */

function Icon({ icon, size = 13 }: { icon: typeof Mail01Icon; size?: number }) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.6}
      aria-hidden="true"
    />
  )
}

/**
 * "Sync now". The icon spins linearly only while working, and finishes the
 * turn it's in when the job is done, so it never stops askew.
 */
export function SyncButton({
  busy,
  onClick,
}: {
  busy: boolean
  onClick: () => void
}) {
  const [prev, setPrev] = useState(busy)
  const [tail, setTail] = useState(false)
  if (prev !== busy) {
    setPrev(busy)
    if (!busy) setTail(!reducedMotion())
  }
  return (
    <button
      type="button"
      className="sync-btn"
      // aria-disabled instead of disabled, so focus stays on the button.
      aria-disabled={busy}
      aria-busy={busy}
      onClick={() => {
        if (!busy) onClick()
      }}
    >
      <span
        className="sync-icon"
        data-spin={busy || tail ? "" : undefined}
        onAnimationIteration={() => {
          if (!busy) setTail(false)
        }}
      >
        <Icon icon={RefreshIcon} size={12} />
      </span>
      Sync now
    </button>
  )
}

function SyncBar({
  sync: s,
  onSync,
}: {
  sync: CompanySync
  onSync?: () => void
}) {
  return (
    <div className="sync-bar">
      <output className="sync-status">{statusText(s.inbox, s.now)}</output>
      {onSync && <SyncButton busy={s.busy} onClick={onSync} />}
    </div>
  )
}

/** Sticky pill for waiting rows. Decoration: fades in, doesn't move. */
function NewPill({ count, onClick }: { count: number; onClick: () => void }) {
  if (!count) return null
  return (
    <div className="sync-pill-wrap">
      <button type="button" className="sync-pill" onClick={onClick}>
        {count} new
        <Icon icon={ArrowUp01Icon} size={12} />
      </button>
    </div>
  )
}

/** How far into the first page's entrance this mount starts. */
function useEnterOffset(entrance: State["entrance"]) {
  const [elapsed] = useState(() =>
    entrance === null ? Infinity : Date.now() - entrance.at
  )
  return elapsed < ENTER_MS ? elapsed : null
}

function EmailList({ s }: { s: CompanySync }) {
  const [all, setAll] = useState(false)
  const offset = useEnterOffset(s.entrance)
  const list = all ? s.shownEmails : s.shownEmails.slice(0, FIRST_PAGE)
  const older = s.shownEmails.length - list.length
  return (
    <>
      <ol
        ref={s.listRef("emails")}
        className="company-list sync-list"
        tabIndex={-1}
        aria-label="Emails"
      >
        {list.map((e) => {
          // The role follows the row, not the position: a row that later lands on top
          // isn't the lead in the entrance.
          const at =
            offset === null ? -1 : (s.entrance?.ids.indexOf(e.id) ?? -1)
          const role = at < 0 ? undefined : at === 0 ? "lead" : "support"
          return (
            <li
              key={e.id}
              className="company-row sync-row"
              data-enter={role}
              style={
                role
                  ? ({ "--enter-at": `${-offset!}ms` } as CSSProperties)
                  : undefined
              }
            >
              <FreshTint key={s.fresh.get(e.id)} at={s.fresh.get(e.id)} />
              <Avatar name={e.from} size={24} />
              <span className="company-row-main">
                <span className="sync-row-top">
                  <span className="company-strong rec-trunc">{e.from}</span>
                  <span className="company-small company-push">
                    {when(e.at, s.now)}
                  </span>
                </span>
                <span className="sync-subject">
                  {e.direction === "ut" && (
                    <span className="sync-out" title="Sent">
                      <Icon icon={SentIcon} size={11} />
                    </span>
                  )}
                  <span className="rec-trunc">{e.subject}</span>
                </span>
                <span className="rec-trunc company-small">{e.preview}</span>
              </span>
            </li>
          )
        })}
      </ol>
      {older > 0 && (
        <button
          type="button"
          className="company-link-btn"
          onClick={() => setAll(true)}
        >
          Show {older} older
        </button>
      )}
    </>
  )
}

export function EmailsPanel({
  sync: s,
  onSync,
  empty,
}: {
  sync: CompanySync
  onSync: () => void
  empty: React.ReactNode
}) {
  if (s.inbox.phase === "frakoblet") return <>{empty}</>
  if (s.inbox.phase === "første")
    return (
      <div className="sync-first">
        <Progress
          className="sync-progress"
          value={s.inbox.done}
          max={s.inbox.total}
          format={(v) => `${nb.format(v)} / ${nb.format(s.inbox.total)}`}
        >
          <span className="sync-progress-head">
            <ProgressLabel>Fetching emails…</ProgressLabel>
            <ProgressValue className="sync-progress-value" />
          </span>
          <ProgressTrack className="sync-track">
            <ProgressIndicator className="sync-indicator" />
          </ProgressTrack>
        </Progress>
        <span className="company-small">
          You can close the sheet. Fetching continues in the background.
        </span>
      </div>
    )
  return (
    <>
      <SyncBar sync={s} onSync={onSync} />
      <NewPill count={s.held.emails.size} onClick={() => s.reveal("emails")} />
      {s.shownEmails.length ? (
        <EmailList s={s} />
      ) : (
        <p className="sync-none">No emails with this company yet.</p>
      )}
    </>
  )
}

export function ActivityPanel({ sync: s }: { sync: CompanySync }) {
  return (
    <>
      {s.connected && <SyncBar sync={s} />}
      <NewPill
        count={s.held.activities.size}
        onClick={() => s.reveal("activities")}
      />
      <ol
        ref={s.listRef("activities")}
        className="company-timeline"
        tabIndex={-1}
        aria-label="Activity"
      >
        {s.shownActivities.map((a) => (
          <li key={a.id}>
            <FreshTint key={s.fresh.get(a.id)} at={s.fresh.get(a.id)} />
            <span className="company-timeline-dot" />
            <span className="company-timeline-line">
              <Avatar name={a.who} />
              <span className="company-strong">{a.who}</span>
              <span className="rec-trunc company-muted">
                {a.what.startsWith(a.who)
                  ? a.what.slice(a.who.length).trim()
                  : a.what}
              </span>
            </span>
            <span className="company-small">{when(a.at, s.now)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

/** Count on the Emails tab. Fixed width and tabular numbers, so the tab stays still. */
export function TabCount({ n }: { n: number | null }) {
  if (n === null) return null
  return <span className="sheet-count">{nb.format(n)}</span>
}
