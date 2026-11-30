import type { ComponentProps } from "react"

import "./spinner.css"

/*
 * Spinner for an action in progress inside a control: a running button, ▶ in a
 * column header. Sits where the icon was, at the same size, next to a label
 * saying what is happening ("Running…"). Never on the mouse cursor, and never
 * as the loading state for a page or table (that is a skeleton).
 *
 * The shape is Tabler's "loader" icon (MIT): eight strokes around the center.
 *
 *   <button aria-disabled="true"><Spinner size={12} /> Running…</button>
 */
export function Spinner({
  size = 14,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={["ui-spinner", className].filter(Boolean).join(" ")}
      {...props}
    >
      <path d="M12 6V3" />
      <path d="M16.25 7.75l2.15-2.15" />
      <path d="M18 12h3" />
      <path d="M16.25 16.25l2.15 2.15" />
      <path d="M12 18v3" />
      <path d="M7.75 16.25l-2.15 2.15" />
      <path d="M6 12H3" />
      <path d="M7.75 7.75L5.6 5.6" />
    </svg>
  )
}
