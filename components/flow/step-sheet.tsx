"use client"

/*
 * The sheet for one step in the flow, built from the Sheet parts. Only what the data
 * model has: the weekly cap, one condition ("Only run if") and "Turn off". Used by
 * FlowPanel, which owns open/closed and undo.
 */

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"

import {
  Sheet,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetSection,
  SheetTitle,
} from "@/components/sheet/sheet"
import { AUTO_RUN_WEEKLY } from "@/lib/workbook/auto-run"
import { priceText, type FlowStep } from "@/lib/workbook/flow"

import { OptionRows } from "./option-rows"

const nb = new Intl.NumberFormat("en-US")

/** The value in the radio list for "Always". No column key is empty. */
const ALWAYS = ""
/** No row selected: the step has a condition other than "found a match". */
const OTHER = "\u0000"

export type FlowSheetStep = FlowStep & {
  /**
   * The key of the step the condition waits on ("Only run if X found a match"),
   * or null. If `condition` is set without `dependsOn`, it's a different
   * condition, and the sheet only shows the text.
   */
  dependsOn?: string | null
}

export function FlowStepSheet({
  step,
  before,
  open,
  onClose,
  onWeeklyChange,
  onConditionChange,
  onTurnOff,
  className,
}: {
  step: FlowSheetStep | null
  /** The steps before this one, in order. */
  before: readonly FlowSheetStep[]
  open: boolean
  onClose: () => void
  onWeeklyChange: (key: string, weekly: number) => void
  onConditionChange?: (key: string, column: string | null) => void
  onTurnOff: (key: string) => void
  className?: string
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      className={className}
    >
      {step && (
        <StepContent
          step={step}
          before={before}
          onWeeklyChange={onWeeklyChange}
          onConditionChange={onConditionChange}
          onTurnOff={onTurnOff}
        />
      )}
    </Sheet>
  )
}

function StepContent({
  step: s,
  before,
  onWeeklyChange,
  onConditionChange,
  onTurnOff,
}: {
  step: FlowSheetStep
  before: readonly FlowSheetStep[]
  onWeeklyChange: (key: string, weekly: number) => void
  onConditionChange?: (key: string, column: string | null) => void
  onTurnOff: (key: string) => void
}) {
  const dep = s.dependsOn ?? null
  const onEarlier = dep !== null && before.some((b) => b.key === dep)
  // A condition that isn't "an earlier step found a match": shown as text.
  const other = !!s.condition && !onEarlier
  const depLabel = before.find((b) => b.key === dep)?.label

  return (
    <>
      <SheetHeader showExpand={false}>
        <SheetTitle>{s.label}</SheetTitle>
      </SheetHeader>
      <SheetBody>
        <SheetSection title="Step">
          <p className="flow-pad">
            {s.source ? `From ${s.source}. ` : ""}
            <span className="flow-muted">
              {priceText(s.price)}
              {s.price ? " per match" : ""}. {nb.format(s.hits)}{" "}
              {s.hits === 1 ? "match" : "matches"} in the table so far.
            </span>
          </p>
        </SheetSection>

        <SheetSection title="Max per week">
          {s.price > 0 ? (
            <>
              <div className="flow-pad">
                <SegmentedControl
                  value={String(s.weekly)}
                  onValueChange={(v) => onWeeklyChange(s.key, Number(v))}
                  className="flow-track"
                  aria-label="Max per week, in credits"
                >
                  <SegmentedControlIndicator className="flow-indicator" />
                  {AUTO_RUN_WEEKLY.map((w) => (
                    <SegmentedControlItem
                      key={w}
                      value={String(w)}
                      className="flow-seg"
                    >
                      {nb.format(w)}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </div>
              <p className="flow-muted flow-pad">
                Credits over seven days. Once the cap is hit, the step won't run
                by itself until the week is over.
              </p>
            </>
          ) : (
            <p className="flow-muted flow-pad">
              This step is free, so it needs no cap.
            </p>
          )}
        </SheetSection>

        <SheetSection title="Only run if">
          {other && (
            <div className="flow-cond">
              <span>Only if {s.condition}</span>
              {onConditionChange && (
                <button
                  type="button"
                  className="flow-link-btn"
                  onClick={() => onConditionChange(s.key, null)}
                >
                  Remove
                </button>
              )}
            </div>
          )}
          {before.length === 0 ? (
            !other && (
              <p className="flow-muted flow-pad">
                This is the first step, so it runs for all new rows.
              </p>
            )
          ) : onConditionChange ? (
            <>
              <OptionRows
                selection="one"
                aria-label="Only run if"
                items={[
                  { value: ALWAYS, label: "Always" },
                  ...before.map((b) => ({
                    value: b.key,
                    label: `${b.label} found a match`,
                  })),
                ]}
                value={onEarlier ? dep! : other ? OTHER : ALWAYS}
                onValueChange={(v) =>
                  onConditionChange(s.key, v === ALWAYS ? null : v)
                }
              />
              <p className="flow-muted flow-pad">
                {onEarlier
                  ? `The row is skipped if ${depLabel} found nothing.`
                  : other
                    ? "Pick a step above to change the condition."
                    : "The step runs for all new rows."}
              </p>
            </>
          ) : (
            !other && (
              <p className="flow-muted flow-pad">
                {s.condition ? `Only if ${s.condition}.` : "Always."}
              </p>
            )
          )}
        </SheetSection>
      </SheetBody>
      <SheetFooter className="flow-sheet-foot">
        <button
          type="button"
          className="company-outline flow-off"
          onClick={() => onTurnOff(s.key)}
        >
          Turn off
        </button>
        <span className="flow-muted">The column stays in the table.</span>
      </SheetFooter>
    </>
  )
}
