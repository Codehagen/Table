"use client"

/*
 * Small display parts for cells and sheets. Appearance only (FreshTint remembers when it started).
 */

import type { ComponentProps } from "react"

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

/** Domain as a rounded chip with a hairline border. */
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

/** Person with a neutral avatar and name. */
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

/** Stage/category: neutral pill, the color is only in the dot. */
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
