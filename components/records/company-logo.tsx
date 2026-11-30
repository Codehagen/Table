"use client"

import { useState, type ComponentProps } from "react"
import "./records.css"

/*
 * Company logo from /api/logo/<domain> (favicon, fetched and cached on the server).
 * Fixed box, so nothing shifts while the image loads. Unknown domain or
 * error gives a neutral tile with the initial, without brand colors.
 */

const px = { sm: 14, md: 20, lg: 28 } as const
type Status = "loading" | "ok" | "error"

const initial = (s: string) =>
  s
    .replace(/^[^A-Za-zÆØÅæøå0-9]+/, "")
    .charAt(0)
    .toUpperCase() || "?"

export type CompanyLogoProps = Omit<ComponentProps<"span">, "children"> & {
  domain: string
  name: string
  size?: keyof typeof px
}

export function CompanyLogo({
  domain,
  name,
  size = "sm",
  className,
  style,
  ...props
}: CompanyLogoProps) {
  const d = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
  const [state, setState] = useState<{ d: string; s: Status }>({
    d,
    s: "loading",
  })
  const status: Status = !d ? "error" : state.d === d ? state.s : "loading"
  const set = (s: Status) => setState({ d, s })
  const n = px[size]

  return (
    <span
      aria-hidden="true"
      data-status={status}
      data-size={size}
      className={["company-logo", className].filter(Boolean).join(" ")}
      style={{ width: n, height: n, fontSize: Math.round(n * 0.58), ...style }}
      {...props}
    >
      {status === "error" && initial(name)}
      {d && status !== "error" && (
        // 14–28 px favicon from our own cache route; next/image adds nothing here.
        // oxlint-disable-next-line next/no-img-element
        <img
          ref={(el) => {
            // Loaded (or failed) before hydration: read the result directly.
            if (!el?.complete || status !== "loading") return
            set(el.naturalWidth > 0 ? "ok" : "error")
          }}
          src={`/api/logo/${encodeURIComponent(d)}`}
          alt=""
          width={n}
          height={n}
          loading="lazy"
          decoding="async"
          onLoad={() => set("ok")}
          onError={() => set("error")}
        />
      )}
    </span>
  )
}
