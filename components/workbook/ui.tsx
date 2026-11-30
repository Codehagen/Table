"use client"

/* Small pieces of the workbook. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import { Add01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useId, type ReactNode } from "react"

export type IconT = typeof Add01Icon

export function Icon({
  icon,
  size = 14,
  className,
}: {
  icon: IconT
  size?: number
  className?: string
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.6}
      className={className}
      aria-hidden="true"
    />
  )
}

export function Tip({
  label,
  children,
}: {
  label: string
  children: React.ReactElement
}) {
  return (
    <Tooltip delay={400}>
      <TooltipTrigger render={children} />
      <TooltipContent className="sheet-tip" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/* ───────────── small pieces ───────────── */

export function LabeledSwitch({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <label htmlFor={id} className="wbk-switch-label">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="wbk-switch"
      >
        <SwitchThumb className="wbk-thumb" />
      </Switch>
      {children}
    </label>
  )
}

/** A run of a column, as the coverage row shows it. */
export type ColumnRun = {
  total: number
  /** Cells that are done (match, no match or error). */
  done: number
  hits: number
  /** Number of rows in the table, so the misses can be laid after the coverage. */
  rows: number
  /** Finished: shows "Done" briefly before the normal coverage comes back. */
  finished: boolean
}

/**
 * Coverage for a column in the row under the column header. During a run it
 * becomes the run's status: "12/30" with two layers in the bar (tried and match),
 * then "Done" with a drawn check. All labels share one grid cell, so nothing shifts.
 */
export function Coverage({ p, run }: { p: number; run?: ColumnRun }) {
  const phase = !run ? "idle" : run.finished ? "done" : "run"
  // Green is always the coverage, which grows as matches land. During a run,
  // the run's misses (no match, error) are laid in grey after the green, so the
  // bar never shrinks because a run found nothing.
  const hit = p / 100
  const misses = run ? run.done - run.hits : 0
  const tried = run ? Math.min(1, hit + misses / Math.max(1, run.rows)) : 0
  return (
    <span
      className="wbk-cov"
      data-phase={phase}
      data-full={phase === "idle" && p === 100 ? "" : undefined}
    >
      <span className="wbk-bar" aria-hidden="true">
        <span
          className="wbk-bar-tried"
          style={{ transform: `scaleX(${tried})` }}
        />
        <span className="wbk-bar-hit" style={{ transform: `scaleX(${hit})` }} />
      </span>
      <span className="wbk-cov-label wbk-num">
        <span data-on={phase === "idle" ? "" : undefined}>
          {p === 100 && <Icon icon={Tick02Icon} size={11} />}
          {p}%
        </span>
        <span data-on={phase === "run" ? "" : undefined}>
          {run?.done ?? 0}/{run?.total ?? 0}
        </span>
        <span data-on={phase === "done" ? "" : undefined}>
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
            <path
              className="wbk-draw"
              d="M2.4 6.3 4.9 8.7 9.6 3.5"
              pathLength={1}
            />
          </svg>
          Done
        </span>
      </span>
    </span>
  )
}
