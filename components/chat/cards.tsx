"use client"

/*
 * The cards and actions all chats share: questions, approval before anything
 * costs credits, a table excerpt, and copy/try again under a reply.
 * Used by "Ask" in the workbook and by Agent.
 *
 *   <QuestionCard questions={[{ sporsmal, valg }]} onAnswer={(svar) => …} />
 *   <ApprovalCard title="Run Email on 6 rows?" max={12} onDecide={(ok) => …} />
 */

import {
  Copy01Icon,
  PlayIcon,
  RefreshIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { useCredits } from "@/components/app-shell/credits"
import { Icon } from "@/components/workbook/ui"
import {
  ChatAction,
  ChatActions,
  ChatCard,
  ChatCardBody,
  ChatCardFooter,
  ChatCardHeader,
  ChatTraceLine,
} from "./chat"

// The button classes (.wbk-primary, .wbk-tbtn) live in workbook.css (knapper-og-menyer.md).
import "@/components/workbook/workbook.css"

const nb = new Intl.NumberFormat("en-US")

export type Question = { sporsmal: string; valg: string[] }
export type Answer = { sporsmal: string; svar: string }

/** Copy and try again under a finished reply. */
export function MessageActions({
  text,
  onRetry,
}: {
  text: string
  onRetry?: () => void
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <ChatActions>
      <ChatAction
        label={copied ? "Copied" : "Copy"}
        onClick={() =>
          navigator.clipboard
            .writeText(text)
            .then(() => setCopied(true))
            .catch(() => {})
        }
      >
        <Icon icon={copied ? Tick02Icon : Copy01Icon} size={13} />
      </ChatAction>
      {onRetry && (
        <ChatAction label="Try again" onClick={onRetry}>
          <Icon icon={RefreshIcon} size={13} />
        </ChatAction>
      )}
    </ChatActions>
  )
}

/**
 * One or more questions with choices, one at a time ("Question 1 of 2").
 * Digits 1–9 pick, Enter moves on, and the last one answers. With no questions yet
 * (they're streaming) it shows "Writing a question".
 */
export function QuestionCard({
  questions,
  onAnswer,
}: {
  questions: Question[]
  onAnswer: (svar: Answer[]) => void
}) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<(string | null)[]>([])
  const [own, setOwn] = useState<string[]>([])
  const form = useRef<HTMLFormElement>(null)

  const q = questions[index]
  if (!q)
    return (
      <ChatCard>
        <div className="chat-q-wait">
          <ChatTraceLine status="running">Writing a question</ChatTraceLine>
        </div>
      </ChatCard>
    )

  const valueOf = (i: number) =>
    own[i]?.trim() || picked[i] || questions[i]?.valg[0] || ""
  const isLast = index === questions.length - 1
  const set = <T,>(list: T[], value: T) => {
    const next = [...list]
    next[index] = value
    return next
  }
  const pick = (v: string | null) => {
    setPicked((p) => set(p, v))
    setOwn((o) => set(o, ""))
  }
  const next = () => {
    if (!valueOf(index)) return
    if (isLast)
      onAnswer(
        questions.map((qq, i) => ({ sporsmal: qq.sporsmal, svar: valueOf(i) }))
      )
    else {
      setIndex(index + 1)
      // The choices are swapped; focus follows, so the keys keep working.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[role="radio"]')?.focus()
      )
    }
  }

  return (
    <ChatCard>
      {/* Arrow keys between choices are handled on the form, like a radio group. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return
          const n = Number(e.key)
          if (n >= 1 && n <= q.valg.length) {
            e.preventDefault()
            pick(q.valg[n - 1] ?? null)
          }
        }}
      >
        <ChatCardHeader
          title={q.sporsmal}
          aside={
            questions.length > 1
              ? `Question ${index + 1} of ${questions.length}`
              : undefined
          }
        />
        <ChatCardBody>
          <RadioGroup
            key={index}
            className="chat-choices"
            aria-label={q.sporsmal}
            value={own[index]?.trim() ? null : (picked[index] ?? q.valg[0])}
            onValueChange={pick}
          >
            {q.valg.map((v, i) => (
              <Radio key={v} value={v} className="chat-choice">
                <span className="chat-choice-n">{i + 1}</span>
                <span className="chat-choice-text">{v}</span>
                <RadioIndicator className="chat-choice-ind">
                  <Icon icon={Tick02Icon} size={12} />
                </RadioIndicator>
              </Radio>
            ))}
          </RadioGroup>
          <input
            className="chat-other"
            value={own[index] ?? ""}
            placeholder="Or write your own answer"
            aria-label="Your own answer"
            onChange={(e) => setOwn((o) => set(o, e.target.value))}
          />
        </ChatCardBody>
        <ChatCardFooter>
          <span>Enter to {isLast ? "answer" : "continue"}</span>
          {index > 0 && (
            <button
              type="button"
              className="wbk-tbtn"
              onClick={() => setIndex(index - 1)}
            >
              Back
            </button>
          )}
          <button type="submit" className="wbk-primary">
            {isLast ? "Answer" : "Next"}
          </button>
        </ChatCardFooter>
      </form>
    </ChatCard>
  )
}

/** Approval before anything costs credits: up to N credits and the balance. */
export function ApprovalCard({
  title,
  children,
  max,
  action = "Run",
  onDecide,
}: {
  title: string
  /** Short explanation below the title. */
  children?: ReactNode
  /** Largest possible charge in credits. */
  max: number
  action?: string
  onDecide: (ok: boolean) => void
}) {
  const { credits } = useCredits()
  return (
    <ChatCard>
      <ChatCardHeader title={title}>{children}</ChatCardHeader>
      <ChatCardBody className="chat-cost">
        <span>Up to</span>
        <span className="chat-cost-n">{nb.format(max)} credits</span>
        <span className="chat-cost-sep" />
        <span>Balance</span>
        <span className="chat-cost-n">{nb.format(credits)}</span>
      </ChatCardBody>
      <ChatCardFooter>
        <span>{max > credits ? "Balance doesn't cover it all" : ""}</span>
        <button
          type="button"
          className="wbk-tbtn"
          onClick={() => onDecide(false)}
        >
          Decline
        </button>
        <button
          type="button"
          className="wbk-primary"
          onClick={() => onDecide(true)}
        >
          <Icon icon={PlayIcon} size={11} />
          {action}
        </button>
      </ChatCardFooter>
    </ChatCard>
  )
}

/** Table excerpt: name (clickable) and one value on the right. */
export function RowsCard({
  header,
  kolonne,
  rader,
  onOpen,
  footer,
}: {
  /** Optional header above the table. */
  header?: ReactNode
  kolonne: string
  rader: { id: string; navn: string; verdi: string }[]
  onOpen?: (id: string) => void
  footer?: ReactNode
}) {
  return (
    <ChatCard>
      {header}
      <table className="chat-rows" data-head={header ? "" : undefined}>
        <thead>
          <tr>
            <th scope="col">Company</th>
            <th scope="col" className="chat-num">
              {kolonne}
            </th>
          </tr>
        </thead>
        <tbody>
          {rader.map((r) => (
            <tr key={r.id}>
              <td>
                {onOpen ? (
                  <button
                    type="button"
                    className="chat-row-btn"
                    onClick={() => onOpen(r.id)}
                  >
                    {r.navn}
                  </button>
                ) : (
                  <span className="chat-row-btn">{r.navn}</span>
                )}
              </td>
              <td className="chat-num">{r.verdi}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {footer}
    </ChatCard>
  )
}
