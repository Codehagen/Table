"use client"

/* Setup for the email waterfall. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import { Spinner } from "@/components/ui/spinner"
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowUp01Icon,
  PlayIcon,
} from "@hugeicons/core-free-icons"
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field"
import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { useState } from "react"

import {
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/sheet/sheet"
import { quietInput } from "@/lib/hooks/touch"

import type { Dispatch, SetStateAction } from "react"
import { type Source, sourceLabel } from "./model"
import { Icon, Tip, LabeledSwitch } from "./ui"

export function WaterfallConfig({
  formId,
  sources,
  onSourcesChange,
  stopFirst,
  onStopFirstChange,
  autoNew,
  onAutoNewChange,
  rowCount,
  price,
  busy,
  onBack,
  onSave,
}: {
  formId: string
  sources: Source[]
  onSourcesChange: Dispatch<SetStateAction<Source[]>>
  stopFirst: boolean
  onStopFirstChange: (v: boolean) => void
  autoNew: boolean
  onAutoNewChange: (v: boolean) => void
  rowCount: number
  /** Price per match from the price list (most expensive source). */
  price: number
  /** Already saving or running: the button says "Running…" and ignores new clicks. */
  busy: boolean
  onBack: () => void
  /** Saves and runs, with "max credits" as the cap on the reservation. */
  onSave: (maxCredits: number) => void
}) {
  const [maxCredits, setMaxCredits] = useState<number | null>(60)
  // Validate late: on blur/submit, then continuously.
  const [maxChecked, setMaxChecked] = useState(false)
  const maxInvalid = maxCredits === null || maxCredits < 1
  return (
    <>
      <SheetHeader>
        <Tip label="Back to enrichments">
          <button
            type="button"
            className="sheet-ibtn"
            aria-label="Back to enrichments"
            onClick={onBack}
          >
            <Icon icon={ArrowLeft01Icon} size={13} />
          </button>
        </Tip>
        <SheetTitle>Email (waterfall)</SheetTitle>
      </SheetHeader>
      <SheetBody>
        <form
          id={formId}
          className="wbk-panel"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setMaxChecked(true)
            if (maxInvalid || maxCredits === null) return
            onSave(maxCredits)
          }}
        >
          <section>
            <h3 className="wbk-h">Inputs</h3>
            {[
              ["Name", "CEO"],
              ["Domain", "Domain"],
            ].map(([a, b]) => (
              <div key={a} className="wbk-map">
                <span className="wbk-muted">{a}</span>
                <span className="wbk-muted">←</span>
                <span className="company-chip">{b}</span>
              </div>
            ))}
          </section>
          <section>
            <h3 className="wbk-h">Sources, in order</h3>
            <ol className="wbk-sources">
              {sources.map((s, i) => (
                <li key={s.id} className="wbk-source">
                  <label
                    htmlFor={`${formId}-${s.id}`}
                    className="wbk-source-label"
                  >
                    <span className="wbk-num wbk-muted">{i + 1}</span>
                    <span className={s.on ? "" : "wbk-muted"}>
                      {sourceLabel(s.label)}
                    </span>
                  </label>
                  <span className="wbk-push">
                    <button
                      type="button"
                      className="sheet-ibtn wbk-flat"
                      aria-label={`Move ${sourceLabel(s.label)} up`}
                      disabled={i === 0}
                      onClick={() =>
                        onSourcesChange((ss) => {
                          const n = [...ss]
                          const [m] = n.splice(i, 1)
                          if (m) n.splice(i - 1, 0, m)
                          return n
                        })
                      }
                    >
                      <Icon icon={ArrowUp01Icon} size={12} />
                    </button>
                    <button
                      type="button"
                      className="sheet-ibtn wbk-flat"
                      aria-label={`Move ${sourceLabel(s.label)} down`}
                      disabled={i === sources.length - 1}
                      onClick={() =>
                        onSourcesChange((ss) => {
                          const n = [...ss]
                          const [m] = n.splice(i, 1)
                          if (m) n.splice(i + 1, 0, m)
                          return n
                        })
                      }
                    >
                      <Icon icon={ArrowDown01Icon} size={12} />
                    </button>
                    <Switch
                      id={`${formId}-${s.id}`}
                      checked={s.on}
                      aria-label={`Use ${sourceLabel(s.label)}`}
                      className="wbk-switch"
                      onCheckedChange={(on) =>
                        onSourcesChange((ss) =>
                          ss.map((x) => (x.id === s.id ? { ...x, on } : x))
                        )
                      }
                    >
                      <SwitchThumb className="wbk-thumb" />
                    </Switch>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="wbk-stack">
            <LabeledSwitch
              checked={stopFirst}
              onCheckedChange={onStopFirstChange}
            >
              Stop at first match
            </LabeledSwitch>
            <LabeledSwitch checked={autoNew} onCheckedChange={onAutoNewChange}>
              Run on new rows
            </LabeledSwitch>
          </section>
          <p className="wbk-estimate">
            ≈ {price} cr per match · max{" "}
            {sources.some((s) => s.on) ? price * rowCount : 0} cr for {rowCount}{" "}
            rows
          </p>
          <Field invalid={maxChecked && maxInvalid} className="wbk-field">
            <FieldLabel className="wbk-field-label">
              Max credits for this run
            </FieldLabel>
            <NumberInput
              value={maxCredits}
              min={1}
              onValueChange={(v) =>
                setMaxCredits(typeof v === "number" ? v : null)
              }
            >
              <NumberInputControl
                className="wbk-numinput wbk-numinput-wide"
                {...quietInput}
                enterKeyHint="done"
                onBlur={(e) => {
                  if (e.currentTarget.value.trim()) setMaxChecked(true)
                }}
              />
            </NumberInput>
            {maxChecked && maxInvalid && (
              <FieldError match className="rec-field-error">
                Enter a number, like 100
              </FieldError>
            )}
          </Field>
        </form>
      </SheetBody>
      <SheetFooter>
        <button type="button" className="company-outline" onClick={onBack}>
          Cancel
        </button>
        <Tip label="Save and run (⌘↵)">
          <button
            type="submit"
            form={formId}
            className="wbk-primary"
            aria-disabled={busy}
            aria-busy={busy}
          >
            {busy ? <Spinner size={12} /> : <Icon icon={PlayIcon} size={11} />}
            {busy ? "Running…" : "Save and run"}
          </button>
        </Tip>
      </SheetFooter>
    </>
  )
}
