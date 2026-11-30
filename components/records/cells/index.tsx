"use client"

/*
 * Small display parts for cells and sheets. Looks only (FreshTint remembers when it started).
 */

import { Alert02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useState, type ComponentProps } from "react"
import "../records.css"

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

/** Domain as a rounded chip with a hairline. */
export function DomainChip({
  className,
  children,
  ...props
}: ComponentProps<"span">) {
  return (
    <span className={cx("chip-domain", className)} {...props}>
      <span className="rec-trunc">{children}</span>
    </span>
  )
}

const initials = (navn: string) =>
  navn
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()

/** Small neutral avatar with initials. */
export function Avatar({
  name,
  size = 14,
  className,
  ...props
}: ComponentProps<"span"> & { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={cx("rec-avatar", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.52) }}
      {...props}
    >
      {name === "System" ? "S" : initials(name).charAt(0)}
    </span>
  )
}

/** Person with neutral avatar and name. */
export function PersonChip({
  name,
  className,
  ...props
}: ComponentProps<"span"> & { name: string }) {
  return (
    <span className={cx("chip-person", className)} {...props}>
      <Avatar name={name} />
      <span className="rec-trunc">{name}</span>
    </span>
  )
}

export type TagTone = "blue" | "violet" | "amber" | "teal" | "green" | "gray"

/** Stage/category: neutral pill, the color lives only in the dot. */
export function TagPill({
  tone = "gray",
  className,
  children,
  ...props
}: ComponentProps<"span"> & { tone?: TagTone }) {
  return (
    <span className={cx("chip-tag", className)} {...props}>
      <span
        className="chip-tag-dot"
        style={{ background: `var(--hue-${tone})` }}
      />
      {children}
    </span>
  )
}

const TINT_MS = 600

/**
 * Background tint for something that just arrived (sync, enrichment): accent ~10%, fades
 * over 600ms. `at` is when it arrived, so a row that remounts continues the
 * tint where it was instead of restarting it. Give it `key={at}`.
 * Place it in an element with `position: relative`.
 */
export function FreshTint({ at }: { at?: number }) {
  const [elapsed] = useState(() =>
    at === undefined ? Infinity : Date.now() - at
  )
  if (elapsed >= TINT_MS) return null
  return (
    <span
      className="fresh-tint"
      aria-hidden="true"
      style={{ animationDelay: `${-elapsed}ms` }}
    />
  )
}

export type EnrichmentState = "idle" | "running" | "value" | "empty" | "error"

const LAND_MS = 240

/**
 * Enrichment value in five states. The source shows as a chip when the cell is hovered.
 *
 * `at` (when the value arrived) drives the landing: the value rises 3px over 240ms,
 * together with FreshTint in the cell. Like FreshTint it continues where it was if
 * the row re-renders, instead of starting over.
 * `previous` gives a small "changed" mark with the previous value.
 */
export function EnrichmentValue({
  state,
  value,
  source,
  at,
  previous,
  className,
  ...props
}: ComponentProps<"span"> & {
  state: EnrichmentState
  value?: string
  source?: string
  at?: number
  previous?: string
}) {
  const [elapsed] = useState(() =>
    at === undefined ? Infinity : Date.now() - at
  )
  const landing = state !== "running" && state !== "idle" && elapsed < LAND_MS
  return (
    <span
      className={cx("enrich", landing && "enrich-land", className)}
      style={landing ? { animationDelay: `${-elapsed}ms` } : undefined}
      data-state={state}
      {...props}
    >
      {state === "running" && (
        <span className="enrich-shimmer" aria-label="Running" />
      )}
      {state === "empty" && <span className="enrich-muted">No match</span>}
      {state === "error" && (
        <span className="enrich-error">
          <HugeiconsIcon
            icon={Alert02Icon}
            size={13}
            strokeWidth={1.7}
            aria-hidden="true"
          />
          Error
        </span>
      )}
      {state === "value" && (
        <>
          <span className="rec-trunc">{value}</span>
          {source && <span className="enrich-source">{source}</span>}
          {previous !== undefined && (
            // The previous value is in the cell details; the cell doesn't take the pointer.
            <span className="enrich-changed" aria-hidden="true" />
          )}
        </>
      )}
    </span>
  )
}
