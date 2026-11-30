"use client"

/*
 * "Runs itself": the flow in a table. The source is the signals that fill
 * the table, and the steps are the columns with "Run on new rows" on
 * (lib/workbook/flow.ts). Two parts:
 *
 *   <FlowLine …>                 the line below the toolbar: the chain in short
 *     <SignalSource sources={…} />
 *   </FlowLine>
 *   <FlowPanel … />              the panel next to the table: the step list
 *
 * The panel is docked (380px) or covers the whole stage (`expanded`). A selected
 * step opens the sheet (FlowStepSheet) on the right. With `onDescribe` and `templates`
 * the panel gets the describe field (FlowDescribe) and the templates (FlowTemplates).
 *
 *   <FlowPanel
 *     sources={data.sources} steps={steps} candidates={candidates}
 *     iconOf={…} priceOf={…}
 *     onWeeklyChange={setAuto}              // null turns the step off
 *     onAdd={(key, at) => …}                // at: position among the steps, or last
 *     onReorder={(keys) => …}               // the whole new order
 *     onConditionChange={(key, col) => …}   // col: the step it waits on, or null
 *     expanded={full} onExpandedChange={setFull}
 *     onClose={() => setOpen(false)}
 *   />
 *
 * Everything is controlled: the table owns the columns, and changes are reported out.
 * `expanded` and `selected` can also be uncontrolled.
 */

import {
  ArrowExpand01Icon,
  ArrowRight01Icon,
  ArrowShrink02Icon,
  Cancel01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Toolbar, ToolbarButton } from "@ui-sdk/react/toolbar"
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react"

import { Icon, Tip } from "@/components/workbook/ui"
import { useControllableState } from "@/lib/hooks/use-controllable-state"
import { AUTO_RUN_WEEKLY } from "@/lib/workbook/auto-run"
import { foldSteps, type FlowColumn, type FlowStep } from "@/lib/workbook/flow"

import { cx, type IconT } from "./card"
import { FlowDescribe, type FlowDescribeResult } from "./describe"
import { FlowList, leaveGhost } from "./list"
import { FlowStepSheet, type FlowSheetStep } from "./step-sheet"
import { FlowTemplates, type FlowTemplate } from "./templates"

import "./flow.css"

export { FlowCard, FlowCardBody, FlowChip, type IconT } from "./card"
export { FlowDescribe, type FlowDescribeResult } from "./describe"
export {
  OptionRows,
  type OptionRowsItem,
  type OptionRowsProps,
} from "./option-rows"
export { FlowStepSheet, type FlowSheetStep } from "./step-sheet"
export { FlowTemplates, type FlowTemplate } from "./templates"

const nb = new Intl.NumberFormat("en-US")

/** Weekly cap, or null to turn the step off. */
type WeeklyChange = (key: string, weekly: number | null) => void

/** The options for one step: weekly cap and "Turn off". Used by the line and the cards. */
function StepItems({
  step,
  onWeeklyChange,
}: {
  step: FlowStep
  onWeeklyChange: WeeklyChange
}) {
  return (
    <>
      <MenuGroup>
        <MenuGroupLabel className="rec-label">
          Max per week, in credits
        </MenuGroupLabel>
        <MenuRadioGroup
          value={String(step.weekly)}
          onValueChange={(v) => onWeeklyChange(step.key, Number(v))}
        >
          {AUTO_RUN_WEEKLY.map((w) => (
            <MenuRadioItem key={w} value={String(w)} className="rec-item">
              {nb.format(w)}
              <MenuItemIndicator className="rec-item-ind">
                <Icon icon={Tick02Icon} />
              </MenuItemIndicator>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuGroup>
      <MenuSeparator className="rec-sep" />
      <MenuItem
        className="rec-item"
        onSelect={() => onWeeklyChange(step.key, null)}
      >
        Turn off “Run on new rows”
      </MenuItem>
    </>
  )
}

/* ───────────── the line ───────────── */

export function FlowLine({
  steps,
  open,
  onOpenChange,
  onWeeklyChange,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Toolbar>, "className"> & {
  className?: string
  steps: FlowStep[]
  /** The panel is open. */
  open: boolean
  onOpenChange: (open: boolean) => void
  onWeeklyChange: WeeklyChange
  /** The source first in the line, usually <SignalSource />. Omit it when the table has none. */
  children?: ReactNode
}) {
  const { head, hidden, tail } = foldSteps(steps)
  const link = (s: FlowStep) => (
    <span key={s.key} className="flow-hop">
      <span className="flow-arrow" aria-hidden="true">
        <Icon icon={ArrowRight01Icon} size={12} />
      </span>
      <Menu>
        <ToolbarButton render={<MenuTrigger />} className="flow-link">
          <span className="flow-clip">{s.label}</span>
        </ToolbarButton>
        <MenuContent className="rec-pop" align="start" sideOffset={4}>
          <StepItems step={s} onWeeklyChange={onWeeklyChange} />
        </MenuContent>
      </Menu>
    </span>
  )
  return (
    <Toolbar
      aria-label="Runs itself"
      className={cx("flow-line", className)}
      {...props}
    >
      {/* Without a signal the line says what it is itself. */}
      {children || <span className="flow-lead">Runs itself</span>}
      {steps.length === 0 ? (
        <span className="flow-none">Nothing runs itself yet</span>
      ) : (
        <>
          {head.map(link)}
          {hidden > 0 && (
            <span className="flow-hop">
              <span className="flow-arrow" aria-hidden="true">
                <Icon icon={ArrowRight01Icon} size={12} />
              </span>
              <ToolbarButton
                className="flow-link flow-fold"
                onClick={() => onOpenChange(true)}
              >
                +{hidden} {hidden === 1 ? "step" : "steps"}
              </ToolbarButton>
            </span>
          )}
          {tail.map(link)}
        </>
      )}
      <span className="flow-grow" />
      <ToolbarButton
        className="flow-link flow-open"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        {/* Both labels share one grid cell, so the width is the longest one's. */}
        <span className="flow-swap" data-show={open ? undefined : ""}>
          {steps.length ? "View flow" : "Set up"}
        </span>
        <span className="flow-swap" data-show={open ? "" : undefined}>
          Hide flow
        </span>
      </ToolbarButton>
    </Toolbar>
  )
}

/* ───────────── the panel ───────────── */

export type FlowPanelProps = Omit<ComponentProps<"aside">, "children"> & {
  /** The signals that fill the table. */
  sources: { id: string; name: string; paused: boolean }[]
  /** The steps in order. `dependsOn` gives the sheet the condition as an option. */
  steps: FlowSheetStep[]
  /** The columns that can be added as steps. */
  candidates: FlowColumn[]
  iconOf: (key: string) => IconT
  priceOf: (key: string) => number
  /** Weekly cap, or null to turn the step off (Delete, "Turn off"). */
  onWeeklyChange: WeeklyChange
  /** Add a column as a step, at position `at` among the steps (omitted: last). */
  onAdd: (key: string, at?: number) => void
  onClose: () => void

  /** Covers the whole stage, with the step list centered. Default: docked. */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  /** The step that is selected and shown in the sheet, or null. */
  selected?: string | null
  defaultSelected?: string | null
  onSelectedChange?: (key: string | null) => void
  /** The whole new order. Without it the steps can't be moved. */
  onReorder?: (keys: string[]) => void
  /** Only run if `column` (an earlier step) found a match. null: always. */
  onConditionChange?: (key: string, column: string | null) => void
  /** Gives the describe field at the top in full page and in the empty state. */
  onDescribe?: (text: string) => Promise<FlowDescribeResult | null>
  /** "Undo" after the description built the flow. */
  onDescribeUndo?: () => void
  /** Gives the templates in the empty state. */
  templates?: FlowTemplate[]
  onTemplatePick?: (id: string) => void
}

type Off = { key: string; label: string; weekly: number; index: number }

export function FlowPanel({
  sources,
  steps,
  candidates,
  iconOf,
  priceOf,
  onWeeklyChange,
  onAdd,
  onClose,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  onReorder,
  onConditionChange,
  onDescribe,
  onDescribeUndo,
  templates,
  onTemplatePick,
  className,
  ...props
}: FlowPanelProps) {
  const [expanded, setExpanded] = useControllableState({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  })
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
  })
  const hintId = useId()
  const list = useRef<HTMLOListElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
  }, [])

  // What was turned off last, so it can be undone. And what screen readers hear.
  const [off, setOff] = useState<Off | null>(null)
  const [said, setSaid] = useState("")
  const undoBtn = useRef<HTMLButtonElement>(null)
  const focusUndo = useRef(false)
  const focusStep = useRef<string | null>(null)
  // If the step comes back (undone, or turned on from the column menu), there's
  // nothing left to undo.
  if (off && steps.some((s) => s.key === off.key)) setOff(null)

  useLayoutEffect(() => {
    if (focusUndo.current && undoBtn.current) {
      focusUndo.current = false
      undoBtn.current.focus()
    }
    const key = focusStep.current
    if (key && steps.some((s) => s.key === key)) {
      focusStep.current = null
      list.current
        ?.querySelector<HTMLElement>(
          `[data-step="${CSS.escape(key)}"] [data-step-card]`
        )
        ?.focus()
    }
  })

  const turnOff = (key: string, from: "list" | "sheet") => {
    const index = steps.findIndex((s) => s.key === key)
    const s = steps[index]
    if (!s) return
    leaveGhost(list.current, key)
    onWeeklyChange(key, null)
    setOff({ key, label: s.label, weekly: s.weekly, index })
    setSaid(`${s.label} no longer runs itself.`)
    if (selected === key) setSelected(null)
    if (from === "sheet") focusUndo.current = true
  }
  const undo = () => {
    if (!off) return
    onAdd(off.key, off.index)
    onWeeklyChange(off.key, off.weekly)
    setSaid(`${off.label} is turned back on.`)
    focusStep.current = off.key
    setOff(null)
  }

  const index = steps.findIndex((s) => s.key === selected)
  const step = steps[index] ?? null
  const sheetOpen = !!step
  // "closed" is only set after the sheet has been open, so the panel doesn't
  // play a closing motion when it appears.
  const [everOpen, setEverOpen] = useState(false)
  if (sheetOpen && !everOpen) setEverOpen(true)
  // The sheet shows the last step while it slides out.
  const before = index > 0 ? steps.slice(0, index) : []
  const [shown, setShown] = useState<{
    step: FlowSheetStep
    before: FlowSheetStep[]
  } | null>(null)
  if (step && (shown?.step !== step || shown.before.length !== before.length))
    setShown({ step, before })

  const empty = steps.length === 0
  // The field always sits at the top. If it disappeared when the flow got its first step,
  // the answer would go too: what was added, and what wasn't understood.
  const showDescribe = !!onDescribe
  const showTemplates = !!templates?.length && !!onTemplatePick && empty
  const canMove = !!onReorder && steps.length > 1

  return (
    <aside
      aria-label="Runs itself"
      className={cx("flow-panel", className)}
      data-expanded={expanded ? "" : undefined}
      {...props}
    >
      <header className="flow-head">
        <h2 className="flow-title">Runs itself</h2>
        <span className="flow-head-actions">
          <Tip label={expanded ? "Narrow panel" : "Full page"}>
            <button
              type="button"
              className="sheet-ibtn"
              aria-label={expanded ? "Narrow panel" : "Full page"}
              aria-pressed={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <Icon
                icon={expanded ? ArrowShrink02Icon : ArrowExpand01Icon}
                size={13}
              />
            </button>
          </Tip>
          <Tip label="Close">
            <button
              ref={close}
              type="button"
              className="sheet-ibtn"
              aria-label="Close"
              onClick={onClose}
            >
              <Icon icon={Cancel01Icon} size={13} />
            </button>
          </Tip>
        </span>
      </header>
      <div
        className="flow-main"
        data-sheet={sheetOpen ? "open" : everOpen ? "closed" : undefined}
      >
        <div className="flow-scroll">
          {showDescribe && (
            <FlowDescribe onDescribe={onDescribe!} onUndo={onDescribeUndo} />
          )}
          <FlowList
            listRef={list}
            sources={sources}
            steps={steps}
            candidates={candidates}
            iconOf={iconOf}
            priceOf={priceOf}
            selected={step ? selected : null}
            onSelect={(key) => setSelected(key === selected ? null : key)}
            onAdd={(key, at) => {
              onAdd(key, at)
              // In full page the sheet opens for the new step. Docked, the sheet
              // would cover the list.
              if (expanded) setSelected(key)
            }}
            onTurnOff={(key) => turnOff(key, "list")}
            onReorder={onReorder}
            onAnnounce={setSaid}
            hintId={empty ? undefined : hintId}
          />
          {off && (
            <p className="flow-off-line">
              <span>
                <span className="flow-strong">{off.label}</span> no longer runs
                itself.
              </span>
              <button
                ref={undoBtn}
                type="button"
                className="flow-link-btn"
                onClick={undo}
              >
                Undo
              </button>
            </p>
          )}
          {showTemplates && (
            <FlowTemplates templates={templates!} onPick={onTemplatePick!} />
          )}
          <div className="flow-foot">
            <p className="flow-muted">
              {candidates.length === 0 && empty
                ? "Add a column to the table first. Then it can run itself for new rows."
                : onReorder
                  ? "Steps run for new rows while the table is open, in the order above."
                  : "Steps run for new rows while the table is open, in column order. Move the columns to change the order."}
              {candidates.length === 0 &&
                !empty &&
                " Every column that can run itself is already included."}
            </p>
            {!empty && (
              <p id={hintId} className="flow-keys">
                {canMove && (
                  <>
                    <span>
                      <kbd>Alt</kbd> <kbd>↑</kbd> <kbd>↓</kbd> moves
                    </span>
                    <span>Drag to move</span>
                  </>
                )}
                <span>
                  <kbd>Delete</kbd> turns off
                </span>
              </p>
            )}
          </div>
          <p className="flow-sr" aria-live="polite">
            {said}
          </p>
        </div>
        <FlowStepSheet
          className="flow-sheet"
          step={shown?.step ?? null}
          before={shown?.before ?? []}
          open={sheetOpen}
          onClose={() => setSelected(null)}
          onWeeklyChange={onWeeklyChange}
          onConditionChange={onConditionChange}
          onTurnOff={(key) => turnOff(key, "sheet")}
        />
      </div>
    </aside>
  )
}
