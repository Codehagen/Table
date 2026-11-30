"use client"

/*
 * Options as rows, the way the waterfall setup in the table does it
 * (components/workbook/waterfall-config.tsx): numbers when order
 * matters, up and down arrows to move, and a switch for on and off.
 *
 *   // Several can be on, in order
 *   <OptionRows items={sources} checked={on} ordered
 *     onCheckedChange={(v, on) => …} onMove={(from, to) => …} />
 *
 *   // Just one: radio buttons, one tab stop and arrow keys between them
 *   <OptionRows selection="one" items={options} value={picked} onValueChange={…} />
 *
 * With selection="one" the whole row is the radio button, so it has no arrows.
 */

import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { useId } from "react"

import { Icon } from "@/components/workbook/ui"

import { cx } from "./card"

import "./flow.css"

export type OptionRowsItem = { value: string; label: string }

type Common = {
  items: readonly OptionRowsItem[]
  className?: string
  "aria-label"?: string
}

export type OptionRowsProps = Common &
  (
    | {
        /** Default: several can be on, each with its own switch. */
        selection?: "many"
        checked: readonly string[]
        onCheckedChange: (value: string, on: boolean) => void
        /** Order matters: numbers in front, and arrows when onMove is given. */
        ordered?: boolean
        onMove?: (from: number, to: number) => void
      }
    | {
        selection: "one"
        value: string
        onValueChange: (value: string) => void
      }
  )

export function OptionRows(props: OptionRowsProps) {
  const id = useId()
  const { items, className } = props

  if (props.selection === "one")
    return (
      <RadioGroup
        className={cx("flow-rows", className)}
        aria-label={props["aria-label"]}
        value={props.value}
        onValueChange={(v) => props.onValueChange(String(v))}
      >
        {items.map((item) => (
          <Radio key={item.value} value={item.value} className="flow-row">
            <span className="flow-row-text">{item.label}</span>
            <span className="flow-row-radio" aria-hidden="true">
              <RadioIndicator className="flow-row-ind">
                <Icon icon={Tick02Icon} size={12} />
              </RadioIndicator>
            </span>
          </Radio>
        ))}
      </RadioGroup>
    )

  const { checked, onCheckedChange, ordered, onMove } = props
  const List = ordered ? "ol" : "ul"
  return (
    <List
      className={cx("flow-rows", className)}
      aria-label={props["aria-label"]}
    >
      {items.map((item, i) => {
        const on = checked.includes(item.value)
        return (
          <li key={item.value} className="flow-row">
            <label htmlFor={`${id}-${i}`} className="flow-row-label">
              {ordered && (
                <span className="flow-row-num">
                  {on
                    ? checked.filter(
                        (v) => items.findIndex((x) => x.value === v) <= i
                      ).length
                    : "–"}
                </span>
              )}
              <span className="flow-row-text" data-off={on ? undefined : ""}>
                {item.label}
              </span>
            </label>
            <span className="flow-row-end">
              {ordered && onMove && (
                <>
                  <button
                    type="button"
                    className="sheet-ibtn flow-flat"
                    aria-label={`Move ${item.label} up`}
                    disabled={i === 0}
                    onClick={() => onMove(i, i - 1)}
                  >
                    <Icon icon={ArrowUp01Icon} size={12} />
                  </button>
                  <button
                    type="button"
                    className="sheet-ibtn flow-flat"
                    aria-label={`Move ${item.label} down`}
                    disabled={i === items.length - 1}
                    onClick={() => onMove(i, i + 1)}
                  >
                    <Icon icon={ArrowDown01Icon} size={12} />
                  </button>
                </>
              )}
              <Switch
                id={`${id}-${i}`}
                checked={on}
                aria-label={`Use ${item.label}`}
                className="flow-switch"
                onCheckedChange={(v) => onCheckedChange(item.value, v)}
              >
                <SwitchThumb className="flow-thumb" />
              </Switch>
            </span>
          </li>
        )
      })}
    </List>
  )
}
