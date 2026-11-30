/*
 * The card in the flow: icon, word (When, Then, Finally), name, subtitle and price,
 * with chips below. Same content in the panel, the list and the templates.
 *
 *   <FlowCard icon={Mail01Icon} word="Then" name="Email" price="2 credits">
 *     <FlowChip>Only if CEO found a match</FlowChip>
 *   </FlowCard>
 *
 * Pure display: no state. In the list the card is a button with the same content
 * (FlowCardBody).
 */

import type { Radar01Icon } from "@hugeicons/core-free-icons"
import type { ComponentProps, ReactNode } from "react"

import { Icon } from "@/components/workbook/ui"

import "./flow.css"

export type IconT = typeof Radar01Icon

export const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ")

/** The content of a card: used by FlowCard and the buttons in the step list. */
export function FlowCardBody({
  icon,
  word,
  name,
  sub,
  price,
  children,
}: {
  icon: IconT
  word: string
  name: string
  sub?: string
  price?: string
  children?: ReactNode
}) {
  return (
    <>
      <span className="flow-tile" aria-hidden="true">
        <Icon icon={icon} size={13} />
      </span>
      <span className="flow-card-main">
        <span className="flow-card-top">
          <span className="flow-word">{word}</span>
          {price && <span className="flow-price">{price}</span>}
        </span>
        <span className="flow-name">{name}</span>
        {sub && <span className="flow-sub">{sub}</span>}
        {children && <span className="flow-chips">{children}</span>}
      </span>
    </>
  )
}

/**
 * One card in the flow: icon, word (When, Then, Finally), name, subtitle and price.
 * The chips (<FlowChip>) are children.
 */
export function FlowCard({
  icon,
  word,
  name,
  sub,
  price,
  action,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  icon: IconT
  word: string
  name: string
  sub?: string
  price?: string
  /** Button in the top right, for example a menu. */
  action?: ReactNode
}) {
  return (
    <div className={cx("flow-card", className)} {...props}>
      <FlowCardBody icon={icon} word={word} name={name} sub={sub} price={price}>
        {children}
      </FlowCardBody>
      {action}
    </div>
  )
}

export function FlowChip({ className, ...props }: ComponentProps<"span">) {
  return <span className={cx("flow-chip", className)} {...props} />
}
