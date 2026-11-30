"use client"

/*
 * OptionPicker: searchable picker (UI SDK Combobox) for stage, account owner and other
 * fixed choices. Same look in the table cell, in the sheet and in the filter.
 *
 *   <OptionPicker options={opts} value="Won" onValueChange={save} onDismiss={cancel} />
 *
 * Opens itself and moves focus to the search field. Picking calls onValueChange;
 * Esc or clicking outside calls onDismiss.
 */

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ui-sdk/react/combobox"
import { useEffect, useRef } from "react"

import { prefersTouch, quietInput } from "@/lib/hooks/touch"

import { PersonChip, TagPill, type TagTone } from "./cells"
import "./records.css"

export type PickerOption = { value: string; label?: string; tone?: TagTone }

export type OptionPickerProps = {
  options: PickerOption[]
  value?: string | null
  /** "person" shows avatar and name, "tag" shows the stage pill. */
  variant?: "tag" | "person"
  onValueChange: (value: string) => void
  onDismiss?: () => void
  "aria-label"?: string
  className?: string
}

export function OptionPicker({
  options,
  value,
  variant = "tag",
  onValueChange,
  onDismiss,
  "aria-label": ariaLabel = "Pick a value",
  className,
}: OptionPickerProps) {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    if (prefersTouch()) return
    ref.current?.focus()
    ref.current?.select()
  }, [])
  const finish = (v: string | null) => {
    if (done.current) return
    done.current = true
    if (v === null) onDismiss?.()
    else onValueChange(v)
  }
  return (
    <div className={["rec-editor", className].filter(Boolean).join(" ")}>
      <Combobox
        defaultOpen
        autoHighlight="always"
        value={value || null}
        onValueChange={(v) => finish(typeof v === "string" ? v : null)}
        onOpenChange={(open) => {
          if (!open) finish(null)
        }}
      >
        <ComboboxInput
          ref={ref}
          {...quietInput}
          enterKeyHint="done"
          className="rec-editor-input"
          placeholder="Search"
          aria-label={ariaLabel}
        />
        <ComboboxContent
          className="rec-pop rec-combo"
          align="start"
          sideOffset={2}
        >
          <ComboboxList>
            {options.map((o) => (
              <ComboboxItem
                key={o.value}
                value={o.value}
                label={o.label ?? o.value}
                className="rec-item"
              >
                {variant === "person" ? (
                  <PersonChip name={o.label ?? o.value} />
                ) : (
                  <TagPill tone={o.tone}>{o.label ?? o.value}</TagPill>
                )}
              </ComboboxItem>
            ))}
          </ComboboxList>
          <ComboboxEmpty className="rec-empty">No match</ComboboxEmpty>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
