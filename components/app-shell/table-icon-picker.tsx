"use client"

/*
 * Pick an icon and color for a table, like in Notion: search, a row of colors
 * and a grid of icons. No emoji. The change shows right away (`onLook`) and
 * is saved with setTableLook; if that fails, it reverts.
 *
 * Opens from "Change icon" in the sidebar's "…" menu (anchored to the row) and
 * on clicking the icon in "All tables" (its own trigger).
 */

import { HugeiconsIcon } from "@hugeicons/react"
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover"
import {
  useState,
  useTransition,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
} from "react"

import { setTableLook } from "@/lib/data/table-actions"
import { prefersTouch, quietInput } from "@/lib/hooks/touch"

import { fold, TABLE_COLORS, TABLE_ICONS } from "./table-icons"
import { toast } from "./toasts"

import "./table-icon-picker.css"

export type TableLook = { icon?: string | null; color?: string }

const COLS = 8
export function TableIconPicker({
  slug,
  name,
  icon,
  color,
  open,
  onOpenChange,
  anchor,
  trigger,
  onLook,
}: {
  slug: string
  name: string
  icon: string | null | undefined
  color: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** The anchor when opened from a menu instead of its own button. */
  anchor?: HTMLElement | null
  /** Own trigger, e.g. the icon in a table cell. */
  trigger?: ReactElement
  /** Shows the change before the server has answered; `null` reverts. */
  onLook: (look: TableLook | null) => void
}) {
  const [query, setQuery] = useState("")
  // Controlled by the parent (the sidebar menu) or by its own trigger.
  const [inner, setInner] = useState(false)
  const isOpen = open ?? inner
  const setOpen = (o: boolean) => {
    setInner(o)
    if (!o) setQuery("")
    onOpenChange?.(o)
  }
  const [, startSave] = useTransition()
  const current = icon || "tabell"
  const q = fold(query.trim())
  const icons = q
    ? TABLE_ICONS.filter((i) => fold(`${i.key} ${i.words}`).includes(q))
    : TABLE_ICONS

  const save = (look: TableLook) => {
    onLook(look)
    startSave(async () => {
      const r = await setTableLook(slug, look)
      if (!r.ok) {
        onLook(null)
        toast(r.error)
      }
    })
  }

  // Arrow keys in the grid, 8 wide; instant, no animation.
  const onGridKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const grid = e.currentTarget.parentElement
    const cells = Array.from(
      grid?.querySelectorAll<HTMLButtonElement>("button") ?? []
    )
    const i = cells.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    const step =
      e.key === "ArrowRight"
        ? 1
        : e.key === "ArrowLeft"
          ? -1
          : e.key === "ArrowDown"
            ? COLS
            : e.key === "ArrowUp"
              ? -COLS
              : 0
    if (!step) return
    e.preventDefault()
    cells[Math.min(cells.length - 1, Math.max(0, i + step))]?.focus()
  }

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      {trigger && <PopoverTrigger render={trigger} />}
      <PopoverContent
        className="rec-pop tip-pop"
        align="start"
        side="bottom"
        sideOffset={6}
        anchor={anchor ?? undefined}
        aria-label={`Icon for ${name}`}
        initialFocus={prefersTouch() ? "none" : "[data-autofocus]"}
      >
        <div className="tip-head">
          <input
            type="search"
            className="tip-search"
            placeholder="Search icons"
            aria-label="Search icons"
            value={query}
            data-autofocus
            {...quietInput}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Arrow down from search to the first icon.
              if (e.key !== "ArrowDown") return
              e.preventDefault()
              e.currentTarget
                .closest(".tip-pop")
                ?.querySelector<HTMLButtonElement>(".tip-grid button")
                ?.focus()
            }}
          />
          <button
            type="button"
            className="tip-reset"
            disabled={!icon}
            onClick={() => save({ icon: null })}
          >
            Remove
          </button>
        </div>

        <fieldset className="tip-colors">
          <legend className="tip-sr">Color</legend>
          {TABLE_COLORS.map((c) => (
            <label
              key={c.value}
              className="tip-swatch"
              title={c.label}
              style={{ "--c": c.value } as CSSProperties}
            >
              <input
                type="radio"
                name={`farge-${slug}`}
                className="tip-sr"
                aria-label={c.label}
                checked={color === c.value}
                onChange={() => save({ color: c.value })}
              />
            </label>
          ))}
        </fieldset>

        {icons.length ? (
          <fieldset
            className="tip-grid"
            style={{ "--c": color } as CSSProperties}
          >
            <legend className="tip-sr">Icons</legend>
            {icons.map((i) => (
              <button
                key={i.key}
                type="button"
                className="tip-icon"
                aria-label={i.words.split(" ")[0]}
                aria-pressed={current === i.key}
                title={i.words.split(" ")[0]}
                onKeyDown={onGridKey}
                onClick={() => {
                  save({ icon: i.key === "tabell" ? null : i.key })
                  setOpen(false)
                }}
              >
                <HugeiconsIcon
                  icon={i.icon}
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden
                />
              </button>
            ))}
          </fieldset>
        ) : (
          <p className="tip-empty">No icons for “{query.trim()}”</p>
        )}
      </PopoverContent>
    </Popover>
  )
}
