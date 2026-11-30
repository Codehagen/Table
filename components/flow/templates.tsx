"use client"

/*
 * The templates: each template shows the flow as it will be, with the same icon
 * tiles and the same line as the cards. Name and price on top, one sentence on
 * what you end up with, and the chain below. Screen readers get the chain as text.
 *
 *   <FlowTemplates
 *     templates={[{ id: "leder", name: "New CEO to HubSpot", line: "…",
 *                   price: 2, icons: [Radar01Icon, UserIcon, Mail01Icon],
 *                   chain: "When new CEO: CEO, Email" }]}
 *     onPick={(id) => useTemplate(id)}
 *   />
 *
 * `price` is credits per new company (0: free). The first icon is the
 * source, the rest are the steps in order.
 */

import { useId, type ComponentProps } from "react"

import { Icon } from "@/components/workbook/ui"

import { cx, type IconT } from "./card"

import "./flow.css"

export type FlowTemplate = {
  id: string
  name: string
  /** One sentence: what you end up with. */
  line: string
  /** Max credits per new company. 0: free. */
  price: number
  /** The source first, then the steps. */
  icons: IconT[]
  /** The chain as text for screen readers, e.g. "When new CEO: Email, HubSpot". */
  chain?: string
}

const priceLine = (n: number) =>
  n ? `Up to ${n} ${n === 1 ? "credit" : "credits"} per company` : "Free"

export function FlowTemplates({
  templates,
  onPick,
  className,
  ...props
}: Omit<ComponentProps<"section">, "children"> & {
  templates: readonly FlowTemplate[]
  onPick: (id: string) => void
}) {
  const titleId = useId()
  if (templates.length === 0) return null
  return (
    <section
      className={cx("flow-templates", className)}
      aria-labelledby={titleId}
      {...props}
    >
      <h3 id={titleId} className="flow-templates-title">
        Start from a template
      </h3>
      <ul>
        {templates.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              className="flow-template"
              onClick={() => onPick(t.id)}
            >
              <span className="flow-template-top">
                <span className="flow-name">{t.name}</span>
                <span className="flow-price">{priceLine(t.price)}</span>
              </span>
              <span className="flow-sub">{t.line}</span>
              <span className="flow-chain" aria-hidden="true">
                {t.icons.map((icon, i) => (
                  // The same icon can appear twice, and the list never changes.
                  // oxlint-disable-next-line react/no-array-index-key
                  <span key={i} className="flow-tile">
                    <Icon icon={icon} size={12} />
                  </span>
                ))}
              </span>
              <span className="flow-sr">
                {t.chain ?? `The source and ${t.icons.length - 1} ${t.icons.length === 2 ? "step" : "steps"}.`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
