import { ImageResponse } from "next/og"

import { MARK_BARS } from "@/components/brand/signalt-mark"

// iOS home screen icon. iOS rounds the corners itself and does not handle transparency,
// so the tile fills the whole surface. Same 16-grid as the favicon.
export const size = { width: 180, height: 180 }
export const contentType = "image/png"

const UNIT = size.width / 16
// Hex because ImageResponse (Satori) does not take oklch.
// Tile: oklch(0.227 0.004 85). Bars: oklch(0.985 0.003 85).
const TILE = "#1d1c1a"
const INK = "#fbfaf8"

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: TILE,
      }}
    >
      {MARK_BARS.map((b) => (
        <div
          key={b.y}
          style={{
            position: "absolute",
            left: b.x * UNIT,
            top: b.y * UNIT,
            width: b.w * UNIT,
            height: 2 * UNIT,
            background: INK,
          }}
        />
      ))}
    </div>,
    size
  )
}
