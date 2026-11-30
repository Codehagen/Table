"use client"

import {
  createContext,
  use,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { PLAN_QUOTA, type CreditState } from "@/lib/credits/catalog"

/*
 * Workspace credits. The initial value comes from the database (the layout),
 * and every credit server action answers with a new balance, which sync()
 * takes in. spend() deducts right away in the view, so the ring follows the
 * cells as they finish, before the server has answered.
 */

type Credits = {
  /** Balance as the top bar shows it. */
  credits: number
  quota: number
  /** Deduct in the view right away, before the server has confirmed. */
  spend: (amount: number) => void
  /**
   * Take in the balance from the server. `settled` is the part of spend() the
   * response covers; the rest is still in flight and still deducted in the view.
   */
  sync: (state: CreditState, settled?: number) => void
}

const CreditsContext = createContext<Credits | null>(null)

export function CreditsProvider({
  initial,
  quota = PLAN_QUOTA,
  children,
}: {
  initial: number
  quota?: number
  children: ReactNode
}) {
  const [credits, setCredits] = useState(initial)
  // Deducted in the view, but not yet confirmed by the server.
  const pending = useRef(0)
  const value = useMemo(
    () => ({
      credits,
      quota,
      spend: (amount: number) => {
        pending.current += amount
        setCredits((c) => Math.max(0, c - amount))
      },
      sync: (state: CreditState, settled = 0) => {
        pending.current = Math.max(0, pending.current - settled)
        setCredits(Math.max(0, state.balance - pending.current))
      },
    }),
    [credits, quota]
  )
  return <CreditsContext value={value}>{children}</CreditsContext>
}

export function useCredits() {
  const ctx = use(CreditsContext)
  if (!ctx) throw new Error("useCredits must be used inside CreditsProvider")
  return ctx
}

const nb = new Intl.NumberFormat("en-US")

/** The ring in the top bar: share left of this month's quota. */
export function CreditsRing() {
  const { credits, quota } = useCredits()
  const left = Math.min(1, credits / Math.max(1, quota))
  return (
    <span className="credits" title="Credits left this month">
      <svg
        viewBox="0 0 20 20"
        width="14"
        height="14"
        style={{ rotate: "-90deg" }}
        aria-hidden
      >
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          stroke="var(--border)"
          strokeWidth="3"
        />
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          className="credits-arc"
          stroke="var(--text)"
          strokeWidth="3"
          strokeDasharray="50.3"
          strokeDashoffset={50.3 * (1 - left)}
        />
      </svg>
      {nb.format(credits)} credits
    </span>
  )
}
