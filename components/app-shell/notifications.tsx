"use client"

/*
 * The bell in the top bar: a small popover with what happened in the
 * workspace, newest first. Today that is runs (done, failed, stopped, running).
 * Unread ones have an --accent dot, and the bell gets the same dot. Read state
 * is stored in a cookie (lib/data/notification-actions.ts), no table.
 *
 * Keyboard: arrow keys move between rows, Enter opens, Esc closes and focus
 * returns to the bell.
 */

import {
  Alert02Icon,
  Clock01Icon,
  Notification01Icon,
  Radar01Icon,
  StopCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover"
import Link from "next/link"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react"

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/data/notification-actions"
import type {
  AppNotification,
  NotificationKind,
} from "@/lib/data/notifications"

import { BASE } from "./nav"
import { Ic } from "./sidebar"

import "./notifications.css"

const nb = new Intl.NumberFormat("en-US")
const klokke = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Oslo",
  hour: "2-digit",
  minute: "2-digit",
})
const ukedag = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Europe/Oslo" })
const dag = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: "Europe/Oslo" })
const dagAar = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Oslo",
  day: "numeric",
  month: "short",
  year: "numeric",
})

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "just now", "5 min ago", "yesterday 2:32 PM", "Monday 9:10 AM", "Nov 12". */
export function relativeTime(iso: string, now = Date.now()) {
  const t = Date.parse(iso)
  const min = Math.floor((now - t) / 60_000)
  if (min < 1) return "just now"
  if (min < 60) return `${min} min ago`
  const today = startOfDay(new Date(now))
  if (t >= today) return `${Math.floor(min / 60)} h ago`
  const d = new Date(t)
  if (t >= today - 86_400_000) return `yesterday ${klokke.format(d)}`
  if (t >= today - 6 * 86_400_000)
    return `${ukedag.format(d)} ${klokke.format(d)}`
  const fmt = d.getFullYear() === new Date(now).getFullYear() ? dag : dagAar
  return fmt
    .format(d)
    .replace(/\.(?= \d{4})/, "")
    .replace(/\.$/, "")
}

const rader = (n: number) => `${nb.format(n)} ${n === 1 ? "row" : "rows"}`
const selskaper = (n: number) =>
  `${nb.format(n)} ${n === 1 ? "new company" : "new companies"}`
const kreditter = (n: number) =>
  `${nb.format(n)} ${n === 1 ? "credit" : "credits"}`

const verb: Record<NotificationKind, string> = {
  done: "finished",
  failed: "failed",
  cancelled: "was stopped",
  running: "is running",
  queued: "is queued",
  signal: "has new matches",
}

/** The line below: rows, credits and who started it. */
export function notificationMeta(n: AppNotification) {
  if (n.signal?.table) return `From ${n.signal.name} · ${n.signal.latest}`
  if (n.signal)
    return `${nb.format(n.signal.count)} "new" · ${n.signal.latest}`
  const parts: string[] = []
  if (n.kind === "done") parts.push(rader(n.rowCount))
  else parts.push(`${nb.format(n.doneCount)} of ${rader(n.rowCount)}`)
  if (n.creditsUsed > 0) parts.push(kreditter(n.creditsUsed))
  if (n.auto) parts.push("ran on new rows")
  else if (n.startedBy) parts.push(`started by ${n.startedBy}`)
  return parts.join(" · ")
}

export function notificationText(n: AppNotification) {
  if (n.signal?.table)
    return `${selskaper(n.signal.count)} added to ${n.signal.table.name}`
  if (n.signal) return `Signal ${n.signal.name} has new matches`
  return `${n.column} run in ${n.table} ${verb[n.kind]}`
}

/** Done and in-progress go to the table, failed and stopped to the runs. */
export function notificationHref(n: AppNotification) {
  if (n.signal?.table) return `${BASE}/tabeller/${n.signal.table.slug}`
  if (n.signal) return `${BASE}/signaler?signal=${n.signal.id}`
  const table = `${BASE}/tabeller/${n.slug}`
  return n.kind === "failed" || n.kind === "cancelled"
    ? `${table}/kjoringer`
    : table
}

export function NotificationIcon({ kind }: { kind: NotificationKind }) {
  if (kind === "running") return <span className="nt-run" aria-hidden />
  const icon =
    kind === "signal"
      ? Radar01Icon
      : kind === "done"
        ? Tick02Icon
        : kind === "failed"
          ? Alert02Icon
          : kind === "queued"
            ? Clock01Icon
            : StopCircleIcon
  return (
    <span className="nt-ic" data-kind={kind}>
      <Ic icon={icon} size={14} className="" />
    </span>
  )
}

/** How often the bell polls while something is running. */
const POLL_MS = 20_000

export function Notifications({ initial }: { initial: AppNotification[] }) {
  const [open, setOpen] = useState(false)
  // A new list from the layout (after a revalidation) replaces ours.
  const [state, setState] = useState({ from: initial, items: initial })
  let items = state.items
  if (state.from !== initial) {
    items = initial
    setState({ from: initial, items: initial })
  }
  const [, startTransition] = useTransition()
  // The clock times are computed from: set when opened and on a new list.
  const [now, setNow] = useState(0)
  const list = useRef<HTMLUListElement>(null)

  const unread = items.filter((n) => n.unread).length
  const busy = items.some((n) => n.kind === "running" || n.kind === "queued")

  const refresh = useCallback(() => {
    startTransition(async () => {
      try {
        const next = await fetchNotifications()
        setState((s) => ({ ...s, items: next }))
        setNow(Date.now())
      } catch {
        // Network gone for a while: keep what we have.
      }
    })
  }, [])

  // Refresh when the tab becomes visible again, and regularly while running.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    const id = busy ? window.setInterval(refresh, POLL_MS) : undefined
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.clearInterval(id)
    }
  }, [busy, refresh])

  // Events present when the popover opened. Anything after that is new.
  const [baseline, setBaseline] = useState<Set<string> | null>(null)
  // Opened or closed with the keyboard: no animation, like the palette.
  const [instant, setInstant] = useState(false)
  const change = (o: boolean, details?: { source?: string }) => {
    setInstant(details?.source === "keyboard")
    setBaseline(o ? new Set(items.map((n) => n.id)) : null)
    setOpen(o)
    if (o) setNow(() => Date.now())
    if (o) refresh()
  }

  /*
   * New events while the popover is open (polled every 20 seconds): the new
   * row lands on top with FreshTint, and the rows below slide down into
   * place (FLIP). Rows present when the popover opened stay still.
   */
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    if (!open) {
      tops.current.clear()
      return
    }
    const rows = list.current?.querySelectorAll<HTMLElement>("li[data-id]")
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const next = new Map<string, number>()
    rows?.forEach((li) => {
      const id = li.dataset.id ?? ""
      const top = li.offsetTop
      next.set(id, top)
      const was = tops.current.get(id)
      if (calm || was === undefined || was === top) return
      li.animate(
        [{ transform: `translateY(${was - top}px)` }, { transform: "none" }],
        { duration: 240, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
      )
    })
    tops.current = next
  }, [open, items])

  const markAll = () => {
    setState((s) => ({
      ...s,
      items: s.items.map((n) => ({ ...n, unread: false })),
    }))
    void markAllNotificationsRead()
    // The button goes inactive; focus the first row instead of dropping out.
    list.current?.querySelector<HTMLElement>(".nt-row")?.focus()
  }

  const openOne = (n: AppNotification) => {
    if (n.unread) {
      setState((s) => ({
        ...s,
        items: s.items.map((x) =>
          x.id === n.id ? { ...x, unread: false } : x
        ),
      }))
      void markNotificationRead(n.id)
    }
    setOpen(false)
  }

  // Arrow keys between rows; Home/End to first and last.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const rows = Array.from(
      list.current?.querySelectorAll<HTMLElement>(".nt-row") ?? []
    )
    const i = rows.indexOf(document.activeElement as HTMLElement)
    let next = -1
    if (e.key === "ArrowDown")
      next = i < 0 ? 0 : Math.min(i + 1, rows.length - 1)
    else if (e.key === "ArrowUp") next = i <= 0 ? 0 : i - 1
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = rows.length - 1
    else return
    e.preventDefault()
    rows[next]?.focus()
  }

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger
        className="ibtn nt-bell"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Ic icon={Notification01Icon} size={16} className="" />
        <span
          className="nt-bell-dot"
          data-on={unread > 0 ? "" : undefined}
          aria-hidden
        />
      </PopoverTrigger>
      <PopoverContent
        className="nt-pop"
        data-instant={instant ? "" : undefined}
        align="end"
        sideOffset={6}
        initialFocus={() =>
          list.current?.querySelector<HTMLElement>(".nt-row") ?? undefined
        }
      >
        <div className="nt-head">
          <PopoverTitle className="nt-title">Notifications</PopoverTitle>
          <button
            type="button"
            className="nt-mark"
            onClick={markAll}
            aria-disabled={unread === 0 ? "true" : undefined}
            disabled={unread === 0}
          >
            Mark all as read
          </button>
        </div>
        {items.length > 0 ? (
          <ul className="nt-list" ref={list}>
            {items.map((n) => (
              <li
                key={n.id}
                data-id={n.id}
                data-fresh={baseline && !baseline.has(n.id) ? "" : undefined}
              >
                <Link
                  href={notificationHref(n)}
                  className="nt-row"
                  onKeyDown={onKeyDown}
                  data-unread={n.unread ? "" : undefined}
                  onClick={() => openOne(n)}
                >
                  <NotificationIcon kind={n.kind} />
                  <span className="nt-body">
                    <span className="nt-text">
                      {n.signal?.table ? (
                        <>
                          {selskaper(n.signal.count)} added to{" "}
                          <span className="nt-name">{n.signal.table.name}</span>
                        </>
                      ) : n.signal ? (
                        <>
                          New matches in{" "}
                          <span className="nt-name">{n.signal.name}</span>
                        </>
                      ) : (
                        <>
                          <span className="nt-name">{n.column}</span> run in{" "}
                          <span className="nt-name">{n.table}</span>{" "}
                          {verb[n.kind]}
                        </>
                      )}
                    </span>
                    <span className="nt-meta">{notificationMeta(n)}</span>
                  </span>
                  <span className="nt-side">
                    <time dateTime={n.at} className="nt-time">
                      {relativeTime(n.at, now)}
                    </time>
                    {/* Always present, so the row doesn't shift when read. */}
                    <span
                      className="nt-dot"
                      data-on={n.unread ? "" : undefined}
                    >
                      {n.unread && <span className="nt-sr">Unread</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="nt-empty">
            <p className="nt-empty-title">No notifications yet</p>
            <p className="nt-empty-text">
              When a run in a table finishes or fails, it shows up here.
            </p>
          </div>
        )}
        <div className="nt-foot">
          <Link
            href={`${BASE}/varsler`}
            className="nt-all"
            onClick={() => setOpen(false)}
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
