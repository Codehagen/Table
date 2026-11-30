"use client"

/*
 * "Ask": the chat in a panel to the left of the table in the workbook (like
 * Sculptor in Clay). Same behavior as shadcn's chatbot template (reasoning,
 * traces, markdown, questions pinned at the bottom, try again), built from the parts
 * in components/chat with UI SDK and our CSS files. Card actions go to the
 * workbook through `onAction`, so it's the table that changes.
 *
 *   <AssistantPanel ctx={ctx} hasColumn={…} onAction={handle} onClose={…} />
 *
 * The conversations are mocked (./script.ts) until the model is wired up.
 */

import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons"
import { Chat, useChat } from "@ai-sdk/react"
import { createChat } from "@shadcn/helpers/ai-sdk"
import { lastAssistantMessageIsCompleteWithApprovalResponses } from "ai"
import { useEffect, useState, type ReactNode } from "react"

import {
  ChatBubble,
  ChatCard,
  ChatCardFooter,
  ChatCardHeader,
  ChatDock,
  ChatItem,
  ChatMarkdown,
  ChatMessage,
  ChatPrompt,
  ChatReasoning,
  ChatScroller,
  ChatTrace,
  ChatTraceLine,
  type TraceStatus,
} from "@/components/chat/chat"
import {
  ApprovalCard,
  MessageActions,
  QuestionCard,
  RowsCard,
} from "@/components/chat/cards"
import { answeredQuestion, mockTransport } from "@/components/chat/mock"
import { Icon, Tip } from "../ui"
import { useSetChatOpen } from "./open-state"
import {
  fallback,
  prompts,
  scenario,
  type AsstMessage,
  type Ctx,
  type Scenario,
} from "./script"

import "./assistant.css"

export type AsstAction =
  /** Add the column if it's missing, and run the first `rows` rows. */
  | { type: "run"; key: string; rows: number }
  /** Open the row in the sheet. */
  | { type: "open-row"; id: string }

type Part = AsstMessage["parts"][number]
type ToolPart<N extends string> = Extract<Part, { type: `tool-${N}` }>
type Start = { scenario?: Scenario; text?: string }

const nb = new Intl.NumberFormat("en-US")

/**
 * Starts a conversation. The Chat instance is owned by the panel, not by useChat, so
 * StrictMode's extra unmount doesn't stop the streaming reply.
 * The conversation is locked to the table as it was when it started.
 */
function startChat(start: Start, ctx: Ctx) {
  const script = start.scenario
    ? scenario(start.scenario, ctx)
    : createChat<AsstMessage>({ messageIdPrefix: "asst-fri" })
  const chat = new Chat<AsstMessage>({
    messages: script.get(0),
    transport: mockTransport(script, { delayMs: 16, fallback }),
    sendAutomaticallyWhen: (o) =>
      answeredQuestion(o.messages) ||
      lastAssistantMessageIsCompleteWithApprovalResponses(o),
  })
  const first = start.scenario ? script.next([]) : null
  if (first) void chat.sendMessage(first)
  else if (start.text) void chat.sendMessage({ text: start.text })
  return chat
}

export function AssistantPanel({
  ctx,
  hasColumn,
  onAction,
}: {
  ctx: Ctx
  /** Whether the column already exists in the table. */
  hasColumn: (key: string) => boolean
  onAction: (a: AsstAction) => void
}) {
  const setOpen = useSetChatOpen()
  const onClose = () => setOpen(false)
  const [chat, setChat] = useState<Chat<AsstMessage> | null>(null)
  const begin = (start: Start) => setChat(startChat(start, ctx))
  // Stop the streaming reply when the conversation changes.
  useEffect(() => () => void chat?.stop(), [chat])

  return (
    // Esc from anywhere in the panel: the listener sits on the panel, not on each control.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <aside
      className="asst"
      aria-label="Ask about the table"
      onKeyDown={(e) => {
        // Escape closes, unless focus is in a menu or popup that owns it.
        if (e.key !== "Escape") return
        const t = e.target instanceof HTMLElement ? e.target : null
        if (t?.closest('[role="menu"], [role="listbox"], [role="dialog"]'))
          return
        e.preventDefault()
        onClose()
      }}
    >
      <header className="asst-head">
        <span className="asst-title">Ask</span>
        <Tip label="New chat">
          <button
            type="button"
            className="ibtn xs"
            aria-label="New chat"
            onClick={() => setChat(null)}
          >
            <Icon icon={Add01Icon} size={13} />
          </button>
        </Tip>
        <Tip label="Close (⌘J)">
          <button
            type="button"
            className="ibtn xs"
            aria-label="Close"
            onClick={onClose}
          >
            <Icon icon={Cancel01Icon} size={12} />
          </button>
        </Tip>
      </header>

      {chat ? (
        <Conversation
          key={chat.id}
          chat={chat}
          hasColumn={hasColumn}
          onAction={onAction}
        />
      ) : (
        <>
          <div className="asst-empty">
            <p className="asst-empty-title">What should we do with the table?</p>
            <p className="asst-empty-text">
              Ask about the rows, or ask for a column. Anything that costs
              credits, I'll check with you first.
            </p>
            <div className="asst-prompts">
              {prompts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="asst-prompt"
                  onClick={() => begin({ scenario: p.id })}
                >
                  <span className="asst-prompt-text">{p.text}</span>
                  <span className="asst-prompt-hint">{p.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <ChatPrompt onSubmit={(text) => begin({ text })} />
        </>
      )}
    </aside>
  )
}

function Conversation({
  chat,
  hasColumn,
  onAction,
}: {
  chat: Chat<AsstMessage>
  hasColumn: (key: string) => boolean
  onAction: (a: AsstAction) => void
}) {
  const {
    messages,
    sendMessage,
    regenerate,
    status,
    stop,
    error,
    addToolOutput,
    addToolApprovalResponse,
  } = useChat<AsstMessage>({ chat })
  const busy = status === "submitted" || status === "streaming"
  const last = messages.at(-1)
  // An unanswered question is pinned at the bottom, above the reply (as in the template).
  const pending =
    last?.role === "assistant"
      ? last.parts.find(
          (p): p is ToolPart<"spor"> =>
            p.type === "tool-spor" &&
            (p.state === "input-streaming" || p.state === "input-available")
        )
      : undefined

  return (
    <>
      <ChatScroller
        follow={`${messages.length}:${last?.parts.filter((p) => p.type !== "text").length ?? 0}`}
        after={
          pending && (
            <ChatDock>
              <QuestionCard
                key={pending.toolCallId}
                questions={
                  pending.state === "input-available"
                    ? pending.input.sporsmal
                    : []
                }
                onAnswer={(svar) =>
                  addToolOutput({
                    tool: "spor",
                    toolCallId: pending.toolCallId,
                    output: { svar },
                  })
                }
              />
            </ChatDock>
          )
        }
      >
        {messages.map((m) => (
          <ChatItem key={m.id} id={m.id} anchor={m.role === "user"}>
            {m.role === "user" ? (
              <ChatMessage align="end">
                <ChatBubble>
                  {m.parts
                    .map((p) => (p.type === "text" ? p.text : ""))
                    .join("")}
                </ChatBubble>
              </ChatMessage>
            ) : (
              <AssistantMessage
                message={m}
                streaming={busy && m.id === last?.id}
                hasColumn={hasColumn}
                onAction={onAction}
                onApprove={(id, approved, run) => {
                  addToolApprovalResponse({ id, approved })
                  if (approved) onAction(run)
                }}
                onRetry={
                  !busy && m.id === last?.id
                    ? () => void regenerate({ messageId: m.id })
                    : undefined
                }
              />
            )}
          </ChatItem>
        ))}
        {status === "submitted" && (
          <ChatItem id="tenker">
            <ChatTrace>
              <ChatTraceLine status="running">Thinking</ChatTraceLine>
            </ChatTrace>
          </ChatItem>
        )}
        {error && (
          <ChatItem id="feil">
            <p className="asst-error" role="alert">
              Reply stopped: {error.message}
            </p>
          </ChatItem>
        )}
      </ChatScroller>
      <ChatPrompt
        busy={busy}
        onStop={() => void stop()}
        onSubmit={(text) => void sendMessage({ text })}
      />
    </>
  )
}

/* ───────────── a reply ───────────── */

type StepPart = Extract<
  Part,
  {
    type:
      | "reasoning"
      | "tool-les_kolonner"
      | "tool-finn_rader"
      | "tool-spor"
      | "tool-kjor_kolonne"
  }
>

function AssistantMessage({
  message,
  streaming,
  hasColumn,
  onAction,
  onApprove,
  onRetry,
}: {
  message: AsstMessage
  streaming: boolean
  hasColumn: (key: string) => boolean
  onAction: (a: AsstAction) => void
  onApprove: (id: string, approved: boolean, run: AsstAction) => void
  onRetry?: () => void
}) {
  const blocks = groupParts(message.parts)
  const reasoning = message.parts.filter((p) => p.type === "reasoning")
  const text = blocks
    .flatMap((b) => (Array.isArray(b) || b.type !== "text" ? [] : b.text))
    .join("\n\n")
  // The reply is waiting on the user (a question or an approval).
  const waiting = message.parts.some(
    (p) =>
      (p.type === "tool-spor" && p.state === "input-available") ||
      (p.type === "tool-kjor_kolonne" && p.state === "approval-requested")
  )

  return (
    <ChatMessage>
      {blocks.map((b, i) => {
        if (Array.isArray(b)) {
          // Steps in a finished reply collapse to one line when there are more than two.
          const tools = b.filter((p) => p.type !== "reasoning")
          const open = streaming && i === blocks.length - 1
          return (
            <ChatTrace
              key={i}
              summary={
                tools.length > 2 && !open ? `${tools.length} steps` : undefined
              }
            >
              {b.map((p, j) =>
                p.type === "reasoning" ? (
                  <ChatReasoning
                    key={`r${j}`}
                    text={p.text}
                    running={streaming && p.state === "streaming"}
                    duration={
                      message.metadata?.reasoningDurations?.[
                        reasoning.indexOf(p)
                      ]
                    }
                  />
                ) : (
                  <StepLine key={p.toolCallId} part={p} streaming={streaming} />
                )
              )}
            </ChatTrace>
          )
        }
        switch (b.type) {
          case "text":
            return <ChatMarkdown key={i}>{b.text}</ChatMarkdown>
          case "tool-foresla_kolonne": {
            if (b.state !== "output-available") return null
            const key = b.input.key
            return (
              <ColumnCard
                key={b.toolCallId}
                input={b.input}
                exists={hasColumn(key)}
                onTry={() => onAction({ type: "run", key, rows: 5 })}
              />
            )
          }
          case "tool-finn_rader":
            return b.state === "output-available" ? (
              <RowsCard
                key={b.toolCallId}
                kolonne={b.input.kolonne}
                rader={b.output.rader}
                onOpen={(id) => onAction({ type: "open-row", id })}
              />
            ) : null
          case "tool-kjor_kolonne":
            return b.state === "approval-requested" ? (
              <ApprovalCard
                key={b.toolCallId}
                title={`Run ${b.input.label} on ${nb.format(b.input.rader)} rows?`}
                max={b.input.rader * b.input.kr}
                onDecide={(ok) =>
                  onApprove(b.approval.id, ok, {
                    type: "run",
                    key: b.input.key,
                    rows: b.input.rader,
                  })
                }
              >
                Credits are charged per match as cells fill. You can stop
                the run in the bottom bar.
              </ApprovalCard>
            ) : null
          default:
            return null
        }
      })}
      {!streaming && !waiting && text && (
        <MessageActions text={text} onRetry={onRetry} />
      )}
    </ChatMessage>
  )
}

/** Text and cards split the reasoning and steps into traces, as in the template. */
function groupParts(parts: Part[]) {
  return mergeText(parts).reduce<(Part | StepPart[])[]>((blocks, p) => {
    if (p.type === "text") {
      if (p.text.trim()) blocks.push(p)
      return blocks
    }
    if (!isStep(p)) {
      if (p.type !== "step-start") blocks.push(p)
      return blocks
    }
    const prev = blocks.at(-1)
    if (Array.isArray(prev)) prev.push(p)
    else blocks.push([p])
    return blocks
  }, [])
}

function isStep(p: Part): p is StepPart {
  switch (p.type) {
    case "reasoning":
    case "tool-les_kolonner":
      return true
    // An excerpt shows as a card when done, as a step while it's fetched.
    case "tool-finn_rader":
      return p.state !== "output-available"
    // An unanswered question sits in the card at the bottom, not in the trace.
    case "tool-spor":
      return p.state === "output-available"
    // A pending approval is a card; an answer to it is a step.
    case "tool-kjor_kolonne":
      return p.state === "output-available" || p.state === "output-denied"
    default:
      return false
  }
}

/** Consecutive text parts become one document. */
function mergeText(parts: Part[]) {
  return parts.reduce<Part[]>((out, p) => {
    const prev = out.at(-1)
    if (p.type === "text" && prev?.type === "text")
      out[out.length - 1] = { ...p, text: `${prev.text}\n\n${p.text}` }
    else out.push(p)
    return out
  }, [])
}

function StepLine({
  part,
  streaming,
}: {
  part: Exclude<StepPart, { type: "reasoning" }>
  streaming: boolean
}) {
  const status: TraceStatus =
    part.state === "output-error"
      ? "error"
      : part.state === "output-available" || part.state === "output-denied"
        ? "done"
        : streaming
          ? "running"
          : "pending"
  let title: ReactNode = part.title ?? "Working"
  let detail: ReactNode
  switch (part.type) {
    case "tool-les_kolonner":
      if (part.state === "output-available")
        detail = `${nb.format(part.output.lest)} cells`
      break
    case "tool-finn_rader":
      if (part.state === "output-available")
        detail = `${nb.format(part.output.treff)} rows`
      break
    case "tool-spor":
      if (part.state === "output-available") {
        title = `Answer: ${part.output.svar.map((s) => s.svar).join(" · ")}`
      }
      break
    case "tool-kjor_kolonne":
      title =
        part.state === "output-denied"
          ? `Didn't run ${part.input?.label ?? "the column"}`
          : `Started ${part.input?.label ?? "the column"} on ${nb.format(part.input?.rader ?? 0)} rows`
      break
  }
  return (
    <ChatTraceLine status={status} detail={detail}>
      {title}
    </ChatTraceLine>
  )
}

/* ───────────── the cards ───────────── */

type ColumnInput = Extract<
  ToolPart<"foresla_kolonne">,
  { state: "output-available" }
>["input"]

/** Suggestion for a column. Try a few rows before all of them. */
function ColumnCard({
  input,
  exists,
  onTry,
}: {
  input: ColumnInput
  exists: boolean
  onTry: () => void
}) {
  return (
    <ChatCard>
      <ChatCardHeader kind={`Enrichment · ${input.kilde}`} title={input.label}>
        {input.begrunnelse}
      </ChatCardHeader>
      <ChatCardFooter>
        <span>
          {exists ? "Already in table" : `${nb.format(input.kr)} cr per match`}
        </span>
        <button type="button" className="company-outline" onClick={onTry}>
          Try on 5 rows
        </button>
      </ChatCardFooter>
    </ChatCard>
  )
}
