import type { SVGProps } from "react"

// The Signalt mark: "Waterfall without accent". Three sources are tried in
// turn, the match is the longest step. Picked from /lab, batch 04.
//
// Drawn on 16×16 with whole pixels (1 unit = 1 px at favicon size).
// The tile is always dark, in light and dark theme, like the favicon and apple-icon.
// Override if needed with --mark-tile and --mark-ink.
// The same geometry lives in app/icon.svg (app/apple-icon.tsx reads MARK_BARS). Change one, change the other.

export const MARK_BARS = [
  { x: 3, y: 3, w: 4 },
  { x: 5, y: 7, w: 4 },
  { x: 7, y: 11, w: 6 },
] as const

type Props = SVGProps<SVGSVGElement> & {
  size?: number
  /** Only the steps in currentColor, no tile. */
  bare?: boolean
}

export function SignaltMark({ size = 22, bare, ...props }: Props) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden
      {...props}
    >
      {!bare && (
        <rect
          width="16"
          height="16"
          rx="4.5"
          shapeRendering="geometricPrecision"
          style={{ fill: "var(--mark-tile, oklch(0.227 0.004 85))" }}
        />
      )}
      {MARK_BARS.map((b) => (
        <rect
          key={b.y}
          x={b.x}
          y={b.y}
          width={b.w}
          height={2}
          style={{
            fill: bare
              ? "currentColor"
              : "var(--mark-ink, oklch(0.985 0.003 85))",
          }}
        />
      ))}
    </svg>
  )
}
