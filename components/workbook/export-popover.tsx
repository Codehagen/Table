"use client"

/*
 * "Export" in the toolbar: a small popover above the table with rows,
 * columns and "Download CSV", like in Clay. The file is built on the server
 * (tabeller/[id]/eksport/csv/route.ts), so it has every row.
 * "Export" in the sidebar links here with ?eksport, which opens the popover.
 *
 * "Google Sheets" puts the same content in a spreadsheet in the user's Drive
 * (lib/integrations/google/export.ts). The state (connected, sheet exists)
 * is fetched when Google Sheets is picked. After OAuth the user comes back with
 * ?eksport&google=tilkoblet, and the popover opens on Google Sheets.
 *
 *   <ExportPopover slug="kunder" counts={{ rows: 40, ready: 12, columns: 9, visibleColumns: 7 }} />
 */

import { Download04Icon } from "@hugeicons/core-free-icons"
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover"
import { ToolbarButton } from "@ui-sdk/react/toolbar"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

import { BASE } from "@/components/app-shell/nav"
import { toast } from "@/components/app-shell/toasts"
import { Spinner } from "@/components/ui/spinner"
import {
  exportToGoogleSheets,
  getSheetsState,
  setGoogleSheetsAutoSync,
} from "@/lib/integrations/google/actions"
import type { SheetsState } from "@/lib/integrations/google/export"

import { Icon, LabeledSwitch } from "./ui"

import "@/components/tables/tables.css"

export type ExportCounts = {
  rows: number
  ready: number
  columns: number
  visibleColumns: number
}

const nb = new Intl.NumberFormat("en-US")
const rader = (n: number) => `${nb.format(n)} ${n === 1 ? "row" : "rows"}`
const kolonner = (n: number) =>
  `${nb.format(n)} ${n === 1 ? "column" : "columns"}`

/** Errors from the OAuth callback (?google=…), in plain words. */
const GOOGLE_ERRORS: Record<string, string> = {
  state: "The Google connection was interrupted or expired. Try again.",
  avbrutt: "The connection was cancelled in Google.",
  "ikke-satt-opp": "Google Sheets isn't set up on the server yet.",
  "google-tilgang":
    "Google didn't grant access to create spreadsheets. Reconnect and leave the Google Drive box checked.",
  google: "Google didn't respond as expected. Try again in a bit.",
}

function since(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (min < 1) return "just now"
  if (min < 60) return `${min} min ago`
  const t = Math.round(min / 60)
  if (t < 24) return `${t}h ago`
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Oslo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso))
}

const openSheet = (url: string) => window.open(url, "_blank", "noopener")

function Choice<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string
  label: string
  value: T
  options: { value: T; label: string; count?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="xp-row">
      <span className="xp-key" id={`xp-${name}`}>
        {label}
      </span>
      <div className="xp-opts" role="radiogroup" aria-labelledby={`xp-${name}`}>
        {options.map((o) => (
          <label key={o.value} className="xp-opt">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span>{o.label}</span>
            {o.count && <span className="xp-count">{o.count}</span>}
          </label>
        ))}
      </div>
    </div>
  )
}

export function ExportPopover({
  slug,
  counts,
}: {
  slug: string
  counts: ExportCounts
}) {
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const asked = params.has("eksport")
  const googleBack = params.get("google")
  const [open, setOpen] = useState(asked)
  const [dest, setDest] = useState<"csv" | "sheets">(
    googleBack ? "sheets" : "csv"
  )
  const [rows, setRows] = useState<"alle" | "klar">("alle")
  const [cols, setCols] = useState<"synlige" | "alle">("synlige")
  const [sheets, setSheets] = useState<SheetsState | null>(null)
  const [gone, setGone] = useState(false)
  const [error, setError] = useState<string | null>(
    googleBack && googleBack !== "tilkoblet"
      ? (GOOGLE_ERRORS[googleBack] ?? GOOGLE_ERRORS.google!)
      : null
  )
  const [running, setRunning] = useState<"lag" | "oppdater" | null>(null)
  const [, startRun] = useTransition()

  // The sidebar link can be clicked while the table is already open:
  // open the popover when ?eksport appears, without an effect.
  const [wasAsked, setWasAsked] = useState(asked)
  if (asked !== wasAsked) {
    setWasAsked(asked)
    if (asked) setOpen(true)
  }

  // The state is fetched from the server the first time Google Sheets shows. It
  // follows the user and the table, not the page, so it isn't cached on the client.
  const wantSheets = open && dest === "sheets" && sheets === null
  useEffect(() => {
    if (!wantSheets) return
    let live = true
    getSheetsState(slug)
      .then((s) => {
        if (live) setSheets(s)
      })
      .catch(() => {
        if (live) setError("Couldn't load the Google connection.")
      })
    return () => {
      live = false
    }
  }, [wantSheets, slug])

  const change = (o: boolean) => {
    setOpen(o)
    // Drop ?eksport and ?google when the popover closes, so it doesn't reopen on refresh.
    if (!o && (asked || googleBack)) router.replace(pathname, { scroll: false })
  }

  const n = rows === "klar" ? counts.ready : counts.rows
  const hiddenCount = counts.columns - counts.visibleColumns
  const c =
    cols === "alle" || hiddenCount === 0
      ? counts.columns
      : counts.visibleColumns

  const back = `${BASE}/tabeller/${slug}?eksport`
  const connectHref = `/api/integrations/google/connect?tilbake=${encodeURIComponent(back)}`

  const runSheets = (mode: "lag" | "oppdater") => {
    if (running || (mode === "lag" && n === 0)) return
    setRunning(mode)
    setError(null)
    startRun(async () => {
      try {
        const r = await exportToGoogleSheets(slug, {
          rows,
          columns: cols,
          mode,
        })
        if (r.ok) {
          setGone(false)
          setSheets(
            (s) =>
              s && {
                ...s,
                link: {
                  url: r.url,
                  lastExportedAt: new Date().toISOString(),
                  rowCount: r.rows,
                  options: { rows, columns: cols },
                  // The switch follows the link, also when a new sheet replaces the old one.
                  autoSync: s.link?.autoSync ?? false,
                },
              }
          )
          toast(
            r.created
              ? `Sheet created with ${rader(r.rows)}.`
              : `Sheet updated with ${rader(r.rows)}.`,
            { action: { label: "Open", onAction: () => openSheet(r.url) } }
          )
        } else if (r.code === "reauth") {
          setSheets((s) => s && { ...s, connection: "reauth" })
        } else if (r.code === "ikke-koblet") {
          setSheets((s) => s && { ...s, connection: null })
        } else if (r.code === "borte") {
          setGone(true)
        } else {
          setError(r.error)
        }
      } catch {
        setError("Google Sheets didn't respond. Try again.")
      } finally {
        setRunning(null)
      }
    })
  }

  return (
    <Popover open={open} onOpenChange={change}>
      <ToolbarButton render={<PopoverTrigger />} className="wbk-tbtn">
        <Icon icon={Download04Icon} size={12} />
        Export
      </ToolbarButton>
      <PopoverContent className="rec-pop xp-pop" align="end" sideOffset={6}>
        <form
          method="get"
          action={`${BASE}/tabeller/${slug}/eksport/csv`}
          onSubmit={(e) => {
            if (n === 0 || dest !== "csv") {
              e.preventDefault()
              return
            }
            // Let the download start before the popover closes.
            setTimeout(() => change(false), 0)
          }}
        >
          <div className="xp-title">Export</div>
          <Choice
            name="til"
            label="To"
            value={dest}
            onChange={(v) => {
              setDest(v)
              setError(null)
            }}
            options={[
              { value: "csv", label: "CSV file" },
              { value: "sheets", label: "Google Sheets" },
            ]}
          />
          <Choice
            name="rader"
            label="Rows"
            value={rows}
            onChange={setRows}
            options={[
              { value: "alle", label: "All", count: nb.format(counts.rows) },
              {
                value: "klar",
                label: "Ready to export",
                count: nb.format(counts.ready),
              },
            ]}
          />
          {/* No hidden columns: "Visible" and "All" are the same. */}
          {hiddenCount > 0 && (
            <Choice
              name="kolonner"
              label="Columns"
              value={cols}
              onChange={setCols}
              options={[
                {
                  value: "synlige",
                  label: "Visible",
                  count: nb.format(counts.visibleColumns),
                },
                {
                  value: "alle",
                  label: `Plus the ${nb.format(hiddenCount)} hidden`,
                  count: nb.format(counts.columns),
                },
              ]}
            />
          )}
          {dest === "csv" ? (
            <>
              <p className="xp-note">
                "Ready to export" has both a CEO and an email. Fetched
                values with no match stay empty. Semicolons and UTF-8, so the
                file opens correctly in Excel.
              </p>
              <div className="xp-foot">
                <span className="xp-status" aria-live="polite">
                  {rader(n)} · {kolonner(c)}
                </span>
                <button
                  type="submit"
                  className="wbk-primary"
                  aria-disabled={n === 0 ? "true" : undefined}
                >
                  Download CSV
                </button>
              </div>
            </>
          ) : (
            <SheetsFoot
              state={sheets}
              gone={gone}
              error={error}
              running={running}
              empty={n === 0}
              status={`${rader(n)} · ${kolonner(c)}`}
              connectHref={connectHref}
              onRun={runSheets}
              onAutoSync={(on) => {
                // Optimistic: the switch moves right away, and goes
                // back with a message if the server says no.
                setSheets(
                  (s) =>
                    s && s.link && { ...s, link: { ...s.link, autoSync: on } }
                )
                void setGoogleSheetsAutoSync(slug, on).then((r) => {
                  if (r.ok) return
                  setSheets(
                    (s) =>
                      s &&
                      s.link && { ...s, link: { ...s.link, autoSync: !on } }
                  )
                  toast("Couldn't change auto-send", {
                    description: r.error,
                  })
                })
              }}
            />
          )}
        </form>
      </PopoverContent>
    </Popover>
  )
}

/**
 * The Google Sheets footer: one explanation and the buttons for the state.
 * Not set up → just the text. Not connected, or needs reconnecting →
 * "Connect Google" (a link: OAuth is a navigation). Connected with no
 * sheet → "Create sheet". Sheet exists → "Open sheet" and "Update sheet".
 */
function SheetsFoot({
  state,
  gone,
  error,
  running,
  empty,
  status,
  connectHref,
  onRun,
  onAutoSync,
}: {
  state: SheetsState | null
  gone: boolean
  error: string | null
  running: "lag" | "oppdater" | null
  empty: boolean
  status: string
  connectHref: string
  onRun: (mode: "lag" | "oppdater") => void
  onAutoSync: (on: boolean) => void
}) {
  const busy = running !== null
  const errorNote = error && (
    <p className="xp-note xp-error" role="alert">
      {error}
    </p>
  )

  // Still loading: same footer, the button waits (the answer comes fast).
  if (!state)
    return (
      <>
        {errorNote}
        <div className="xp-foot">
          <span className="xp-status">{status}</span>
          <button type="button" className="wbk-primary" aria-disabled="true">
            Create sheet
          </button>
        </div>
      </>
    )

  if (!state.configured)
    return (
      <p className="xp-note">
        Google Sheets isn't set up on the server yet. Download the CSV and open
        it in Google Sheets for now.
      </p>
    )

  if (state.connection !== "ok")
    return (
      <>
        {errorNote}
        <p className="xp-note">
          {state.connection === "reauth"
            ? "Google access no longer works. Reconnect to create or update sheets."
            : "The sheet is created in your Google Drive. Signalt only gets access to sheets it creates, no other files."}
        </p>
        <div className="xp-foot">
          <span className="xp-status">{status}</span>
          <a className="wbk-primary" href={connectHref}>
            {state.connection === "reauth"
              ? "Reconnect"
              : "Connect Google"}
          </a>
        </div>
      </>
    )

  const link = gone ? null : state.link
  const label = (mode: "lag" | "oppdater", idle: string) =>
    running === mode ? (
      <>
        <Spinner size={12} />
        {mode === "lag" ? "Creating sheet…" : "Updating…"}
      </>
    ) : (
      idle
    )

  return (
    <>
      {errorNote}
      <p className="xp-note">
        {gone
          ? "The sheet no longer exists in Google Drive, or Signalt lost access to it. Create a new sheet."
          : link
            ? `Update clears the "Signalt" tab and rewrites everything. Last updated ${since(link.lastExportedAt)}, ${rader(link.rowCount)}.`
            : `A new sheet in Google Drive${state.email ? ` (${state.email})` : ""} with a "Signalt" tab. Same content as the CSV.`}
      </p>
      {link && (
        <div className="xp-auto">
          <LabeledSwitch checked={link.autoSync} onCheckedChange={onAutoSync}>
            Send new rows automatically
          </LabeledSwitch>
          <p className="xp-auto-hint">
            New companies in the table, including from signals, are added to the
            bottom of the sheet when someone opens Signalt.
          </p>
        </div>
      )}
      <div className="xp-foot">
        <span className="xp-status" aria-live="polite">
          {status}
        </span>
        {link ? (
          <span className="xp-actions">
            <a
              className="wbk-tbtn"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open sheet
            </a>
            <button
              type="button"
              className="wbk-primary"
              aria-disabled={busy ? "true" : undefined}
              aria-busy={running === "oppdater"}
              onClick={() => onRun("oppdater")}
            >
              {label("oppdater", "Update sheet")}
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="wbk-primary"
            aria-disabled={busy || empty ? "true" : undefined}
            aria-busy={running === "lag"}
            onClick={() => onRun("lag")}
          >
            {label("lag", gone ? "Create new sheet" : "Create sheet")}
          </button>
        )}
      </div>
    </>
  )
}
