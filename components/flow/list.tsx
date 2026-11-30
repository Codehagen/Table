"use client"

/*
 * The step list in the panel: the source card, then one card per step with a line
 * between. "+" on the line adds a step there. The whole card can be dragged, and
 * Alt+arrow up/down moves the focused card. Delete or Backspace
 * turns the step off. Used only by FlowPanel.
 *
 * Choreography:
 * - Several steps arrive at once (template, description): one wave from the top,
 *   with shrinking gaps (0, 50, 90, 120 … ms).
 * - A single new step grows out of the "+" above it, while the cards below slide down.
 * - A removed step gives up its space right away, and a copy fades out where it
 *   was (leaveGhost), while the cards below slide up.
 * - Drag and drop glides to the new place (FLIP). The keyboard moves instantly.
 * - Nothing animates on first render.
 */

import {
  Add01Icon,
  DragDropVerticalIcon,
  Radar01Icon,
} from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type Ref,
} from "react"

import { Icon } from "@/components/workbook/ui"
import { priceText, type FlowColumn, type FlowStep } from "@/lib/workbook/flow"

import { FlowCard, FlowCardBody, FlowChip, type IconT } from "./card"

const nb = new Intl.NumberFormat("en-US")

/** The delay for card number i in a wave. The gaps shrink. */
const WAVE = [0, 50, 90, 120, 145, 165, 180]
const delayOf = (i: number) => WAVE[Math.min(i, WAVE.length - 1)]!
const GLIDE = { duration: 220, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches

export const wordOf = (i: number, total: number) =>
  i === total - 1 && total > 1 ? "Finally" : "Then"

/*
 * A step being removed gives up its space right away. A copy of the card fades
 * out where it was, while the cards below slide up. Called before the step is removed.
 */
export function leaveGhost(list: HTMLElement | null, key: string) {
  const el = list?.querySelector<HTMLElement>(
    `[data-step="${CSS.escape(key)}"] .flow-card`
  )
  if (!list || !el || calm()) return
  const a = el.getBoundingClientRect()
  const b = list.getBoundingClientRect()
  const ghost = el.cloneNode(true) as HTMLElement
  ghost.className = "flow-card flow-ghost"
  ghost.removeAttribute("aria-current")
  ghost.removeAttribute("data-step-card")
  ghost.setAttribute("aria-hidden", "true")
  ghost.tabIndex = -1
  Object.assign(ghost.style, {
    top: `${a.top - b.top}px`,
    left: `${a.left - b.left}px`,
    width: `${a.width}px`,
  })
  list.append(ghost)
  ghost.addEventListener("animationend", () => ghost.remove(), { once: true })
}

function AddButton({
  candidates,
  priceOf,
  onAdd,
  label,
  className,
}: {
  candidates: readonly FlowColumn[]
  priceOf: (key: string) => number
  onAdd: (key: string) => void
  label?: string
  className: string
}) {
  return (
    <Menu>
      <MenuTrigger
        className={className}
        aria-label={label ? undefined : "Add step here"}
        aria-disabled={candidates.length === 0 || undefined}
      >
        <Icon icon={Add01Icon} size={12} />
        {label}
      </MenuTrigger>
      <MenuContent className="rec-pop" align="center" sideOffset={4}>
        <MenuGroup>
          <MenuGroupLabel className="rec-label">
            Columns in the table
          </MenuGroupLabel>
          {candidates.map((c) => (
            <MenuItem
              key={c.key}
              className="rec-item"
              onSelect={() => onAdd(c.key)}
            >
              {c.label}
              <span className="rec-item-ind flow-muted">
                {priceText(priceOf(c.key))}
              </span>
            </MenuItem>
          ))}
        </MenuGroup>
      </MenuContent>
    </Menu>
  )
}

export function FlowList({
  sources,
  steps,
  candidates,
  iconOf,
  priceOf,
  selected,
  onSelect,
  onAdd,
  onTurnOff,
  onReorder,
  onAnnounce,
  hintId,
  listRef,
}: {
  sources: readonly { id: string; name: string; paused: boolean }[]
  steps: readonly FlowStep[]
  candidates: readonly FlowColumn[]
  iconOf: (key: string) => IconT
  priceOf: (key: string) => number
  selected: string | null
  onSelect: (key: string) => void
  onAdd: (key: string, at?: number) => void
  /** Turns the step off. The panel creates the fading copy. */
  onTurnOff: (key: string, index: number) => void
  onReorder?: (keys: string[]) => void
  onAnnounce: (text: string) => void
  /** The id of the text with the shortcuts. */
  hintId?: string
  listRef: Ref<HTMLOListElement>
}) {
  const total = steps.length
  const keys = steps.map((s) => s.key)
  const sig = keys.join("\u0000")
  const canMove = !!onReorder && total > 1

  /* ── drag and drop ── */
  const [drag, setDragState] = useState<string | null>(null)
  // Drop targets read the ref: a quick drag arrives before the next render,
  // and they must already know what's being dragged.
  const dragging = useRef<string | null>(null)
  const setDrag = (key: string | null) => {
    dragging.current = key
    setDragState(key)
  }
  const [over, setOver] = useState<number | null>(null)
  const overRef = useRef<number | null>(null)
  const setOverAt = (to: number | null) => {
    if (overRef.current === to) return
    overRef.current = to
    setOver(to)
  }

  /** The new order when step `key` is placed at position `to` (0…total). */
  const orderWith = (key: string, to: number) => {
    const from = keys.indexOf(key)
    const rest = keys.filter((k) => k !== key)
    // If the step moves down, the position is one less once it's been taken out.
    rest.splice(to > from ? to - 1 : to, 0, key)
    return rest
  }
  const announceMove = (key: string, next: string[]) => {
    const s = steps.find((x) => x.key === key)
    onAnnounce(
      `${s?.label ?? "The step"} moved to position ${next.indexOf(key) + 1} of ${next.length}.`
    )
  }

  /** Drop target: the dragged step lands at position `to`. */
  const dropAt = (to: number) => ({
    // Both enter and over must accept the drop, or the browser rejects it.
    onDragEnter: (e: DragEvent) => {
      if (!dragging.current) return
      e.preventDefault()
      setOverAt(to)
    },
    onDragOver: (e: DragEvent) => {
      if (!dragging.current) return
      e.preventDefault()
      e.dataTransfer.dropEffect = "move"
      setOverAt(to)
    },
    onDrop: (e: DragEvent) => {
      const key = dragging.current
      if (!key) return
      e.preventDefault()
      setDrag(null)
      setOverAt(null)
      const next = orderWith(key, to)
      if (next.join("\u0000") === sig) return
      onReorder?.(next)
      announceMove(key, next)
    },
  })

  /* ── which cards are new, and how they enter ── */
  const [known, setKnown] = useState<string | null>(null)
  const [enter, setEnter] = useState<Record<string, number | "add">>({})
  if (known !== sig) {
    setKnown(sig)
    const before = known === null ? null : new Set(known.split("\u0000"))
    const fresh = before ? keys.filter((k) => !before.has(k)) : []
    setEnter(
      fresh.length === 1
        ? { [fresh[0]!]: "add" }
        : Object.fromEntries(fresh.map((k, i) => [k, delayOf(i)]))
    )
  }

  /* ── FLIP: cards already there glide to their new place ── */
  const items = useRef(new Map<string, HTMLLIElement>())
  const cards = useRef(new Map<string, HTMLButtonElement>())
  const tops = useRef(new Map<string, number>())
  const measured = useRef<string | null>(null)
  // The order the keyboard asked for. When it comes back, it moves without gliding.
  const instant = useRef<string | null>(null)
  // Focus after moving with the keyboard, and after deleting.
  const focusKey = useRef<string | null>(null)
  const focusAfter = useRef<{ index: number; total: number } | null>(null)

  useLayoutEffect(() => {
    // Only when the steps themselves change. A wider surface also moves the cards,
    // but that's nothing to show.
    const changed = measured.current !== null && measured.current !== sig
    const move = changed && instant.current !== sig && !calm()
    if (instant.current === sig) instant.current = null
    measured.current = sig
    for (const [key, el] of items.current) {
      const top = el.offsetTop
      const was = tops.current.get(key)
      if (move && was !== undefined && was !== top)
        el.animate(
          [{ transform: `translateY(${was - top}px)` }, { transform: "none" }],
          GLIDE
        )
      tops.current.set(key, top)
    }
    for (const key of tops.current.keys())
      if (!items.current.has(key)) tops.current.delete(key)

    if (focusKey.current) {
      const el = cards.current.get(focusKey.current)
      if (el && keys.includes(focusKey.current)) {
        if (document.activeElement !== el) el.focus({ preventScroll: false })
        focusKey.current = null
      }
    }
    // Deleting goes through the parent: wait until the step is actually gone, and
    // give focus to the card that took its place (or "Add step").
    const after = focusAfter.current
    if (after && total < after.total) {
      focusAfter.current = null
      const key = keys[Math.min(after.index, total - 1)]
      const el = key ? cards.current.get(key) : null
      ;(
        el ?? items.current.get("end")?.querySelector<HTMLElement>("button")
      )?.focus()
    }
  })

  const itemRef = (key: string) => (el: HTMLLIElement | null) => {
    if (el) items.current.set(key, el)
    else items.current.delete(key)
  }
  const cardRef = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) cards.current.set(key, el)
    else cards.current.delete(key)
  }

  const turnOff = (key: string, i: number) => {
    focusAfter.current = { index: i, total }
    onTurnOff(key, i)
  }

  return (
    <ol ref={listRef} className="flow-list">
      {(sources.length ? sources : [null]).map((s, si) => (
        // Drop on the source: the step goes first.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <li
          key={s?.id ?? "none"}
          ref={si === 0 ? itemRef("source") : undefined}
          className="flow-item"
          {...dropAt(0)}
        >
          {si > 0 && <span className="flow-gap" aria-hidden="true" />}
          {s ? (
            <FlowCard
              icon={Radar01Icon}
              word="When"
              name={s.name}
              sub={
                s.paused
                  ? "Paused. No new companies are added."
                  : "finds a new company and adds it as a row"
              }
              data-off={s.paused ? "" : undefined}
            />
          ) : (
            <FlowCard
              icon={Radar01Icon}
              word="When"
              name="New rows in the table"
              sub="No signals fill this table. Connect a saved signal to it from Signals."
              data-empty=""
            />
          )}
        </li>
      ))}
      {steps.map((s, i) => {
        const e = enter[s.key]
        return (
          // Drop target for drag and drop. The keyboard moves with Alt+arrow on the card.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
          <li
            key={s.key}
            ref={itemRef(s.key)}
            className="flow-item"
            data-step={s.key}
            data-enter={
              e === undefined ? undefined : e === "add" ? "add" : "wave"
            }
            data-dragging={drag === s.key ? "" : undefined}
            data-over={
              over === i && drag !== s.key && keys[i - 1] !== drag
                ? ""
                : undefined
            }
            style={
              { "--e": `${typeof e === "number" ? e : 0}ms` } as CSSProperties
            }
            {...dropAt(i)}
          >
            <span className="flow-gap">
              {candidates.length > 0 && (
                <AddButton
                  className="flow-plus"
                  candidates={candidates}
                  priceOf={priceOf}
                  onAdd={(k) => onAdd(k, i)}
                />
              )}
            </span>
            {/* The whole card can be dragged. The handle on the left shows that it can. */}
            <span
              className="flow-card-row"
              draggable={canMove}
              data-movable={canMove ? "" : undefined}
              onDragStart={(ev) => {
                if (!canMove) return
                ev.dataTransfer.effectAllowed = "move"
                // Firefox won't start a drag without data.
                ev.dataTransfer.setData("text/plain", s.label)
                setDrag(s.key)
              }}
              onDragEnd={() => {
                setDrag(null)
                setOverAt(null)
              }}
            >
              {canMove && (
                <span className="flow-grip" aria-hidden="true">
                  <Icon icon={DragDropVerticalIcon} size={14} />
                </span>
              )}
              <button
                ref={cardRef(s.key)}
                type="button"
                className="flow-card"
                data-step-card=""
                aria-current={selected === s.key ? "true" : undefined}
                aria-describedby={hintId}
                aria-keyshortcuts={
                  canMove
                    ? "Alt+ArrowUp Alt+ArrowDown Delete Backspace"
                    : "Delete Backspace"
                }
                onClick={() => onSelect(s.key)}
                onKeyDown={(ev) => {
                  if (ev.key === "Delete" || ev.key === "Backspace") {
                    ev.preventDefault()
                    turnOff(s.key, i)
                    return
                  }
                  if (!ev.altKey || !canMove) return
                  const to =
                    ev.key === "ArrowUp" && i > 0
                      ? i - 1
                      : ev.key === "ArrowDown" && i < total - 1
                        ? i + 2
                        : -1
                  if (to === -1) return
                  ev.preventDefault()
                  const next = orderWith(s.key, to)
                  instant.current = next.join("\u0000")
                  focusKey.current = s.key
                  onReorder?.(next)
                  announceMove(s.key, next)
                }}
              >
                <FlowCardBody
                  icon={iconOf(s.key)}
                  word={wordOf(i, total)}
                  name={s.label}
                  sub={[s.source, `${nb.format(s.hits)} ${s.hits === 1 ? "match" : "matches"}`]
                    .filter(Boolean)
                    .join(" · ")}
                  price={priceText(s.price)}
                >
                  {s.condition && <FlowChip>Only if {s.condition}</FlowChip>}
                  {s.price > 0 && (
                    <FlowChip>
                      Max {nb.format(s.weekly)} credits a week
                    </FlowChip>
                  )}
                </FlowCardBody>
              </button>
            </span>
          </li>
        )
      })}
      {/* Drop below the last step: the step goes last. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <li
        ref={itemRef("end")}
        className="flow-item"
        data-over={
          over === total && drag && keys[total - 1] !== drag ? "" : undefined
        }
        {...dropAt(total)}
      >
        <span className="flow-gap" />
        <AddButton
          className="company-outline flow-add"
          label="Add step"
          candidates={candidates}
          priceOf={priceOf}
          onAdd={(k) => onAdd(k)}
        />
      </li>
    </ol>
  )
}
