"use client"

import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp02Icon,
  StopIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import {
  MessageScroller,
  useMessageScroller,
} from "@shadcn/react/message-scroller"
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible"
import { Textarea } from "@ui-sdk/react/textarea"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Spinner } from "@/components/ui/spinner"
import { Icon, Tip } from "@/components/workbook/ui"

import "./chat.css"

/*
 * Parts for a conversation in a panel (the chat next to the workbook).
 * Same structure and behavior as shadcn's chatbot template (Message,
 * Bubble, Trace, reasoning, MessageScroller, PromptForm), but with UI SDK and our
 * CSS files.
 *
 *   <ChatScroller after={<QuestionCard … />}>
 *     <ChatItem id={m.id} anchor={m.role === "user"}>
 *       <ChatMessage align="end"><ChatBubble>Hi</ChatBubble></ChatMessage>
 *     </ChatItem>
 *     <ChatItem id={m.id}>
 *       <ChatMessage>
 *         <ChatTrace>
 *           <ChatReasoning text={…} running={…} duration={…} />
 *           <ChatTraceLine status="running">Reading the column</ChatTraceLine>
 *         </ChatTrace>
 *         <ChatMarkdown>{text}</ChatMarkdown>
 *       </ChatMessage>
 *     </ChatItem>
 *   </ChatScroller>
 *   <ChatPrompt onSubmit={send} busy={busy} onStop={stop} />
 *
 * Scrolling is the headless MessageScroller from @shadcn/react: the user's
 * message settles at the top, and the reply is followed as it arrives. It's the only
 * exception to "UI SDK only" (see docs/design/chat.md).
 */

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")
const nb = new Intl.NumberFormat("en-US")

/* ───────────── scrolling ───────────── */

/** The surface messages scroll in, with a "to bottom" button. */
export function ChatScroller({
  children,
  after,
  label = "Conversation",
  follow,
}: {
  children: ReactNode
  /** Pinned at the bottom of the surface, above the messages (a pending question). */
  after?: ReactNode
  label?: string
  /** Changes when something new arrives in the reply (a step, a card); it then scrolls to the bottom. */
  follow?: string | number
}) {
  return (
    <MessageScroller.Provider autoScroll>
      <Follow value={follow} />
      <MessageScroller.Root className="chat-scroller">
        <MessageScroller.Viewport className="chat-viewport" aria-label={label}>
          <MessageScroller.Content className="chat-content">
            {children}
          </MessageScroller.Content>
          {after}
        </MessageScroller.Viewport>
        <MessageScroller.Button
          className="chat-scroll-btn ibtn"
          aria-label="Jump to latest message"
        >
          <Icon icon={ArrowDown01Icon} size={14} />
        </MessageScroller.Button>
      </MessageScroller.Root>
    </MessageScroller.Provider>
  )
}

function Follow({ value }: { value?: string | number }) {
  const { scrollToEnd } = useMessageScroller()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (value === undefined) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    scrollToEnd({ behavior: reduce ? "auto" : "smooth" })
  }, [value, scrollToEnd])
  return null
}

/** One message in the scroller. `anchor` on the user's messages, so they settle at the top. */
export function ChatItem({
  id,
  anchor = false,
  children,
}: {
  id: string
  anchor?: boolean
  children: ReactNode
}) {
  return (
    <MessageScroller.Item
      messageId={id}
      scrollAnchor={anchor}
      className="chat-item"
    >
      {children}
    </MessageScroller.Item>
  )
}

/** Pinned at the bottom of the scroller, above the last reply (like the question card in the template). */
export function ChatDock({ children }: { children: ReactNode }) {
  return <div className="chat-dock">{children}</div>
}

/* ───────────── messages ───────────── */

export function ChatMessage({
  align = "start",
  className,
  ...props
}: ComponentProps<"div"> & { align?: "start" | "end" }) {
  return (
    <div data-align={align} className={cx("chat-msg", className)} {...props} />
  )
}

/** The user's message: gray bubble on the right. */
export function ChatBubble({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("chat-bubble", className)} {...props} />
}

/** Reply text in markdown (bold, lists, tables, links), also while streaming. */
export function ChatMarkdown({ children }: { children: string }) {
  return (
    <div className="chat-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  )
}

/** Actions under a reply. Icon buttons with Tip. */
export function ChatActions({ children }: { children: ReactNode }) {
  return <div className="chat-actions">{children}</div>
}
export function ChatAction({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tip label={label}>
      <button
        type="button"
        className="ibtn"
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </button>
    </Tip>
  )
}

/* ───────────── traces (reasoning and steps) ───────────── */

export type TraceStatus = "running" | "done" | "error" | "pending"

/** A group of steps. With `summary` it collapses to one line when the reply is done. */
export function ChatTrace({
  children,
  summary,
}: {
  children: ReactNode
  summary?: string
}) {
  const [open, setOpen] = useState(false)
  if (!summary) return <div className="chat-trace">{children}</div>
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="chat-trace">
      <CollapsibleTrigger className="chat-trace-toggle">
        <span className="chat-line-title">{summary}</span>
        <span className="chat-trace-chev">
          <Icon icon={ArrowRight01Icon} size={12} />
        </span>
      </CollapsibleTrigger>
      <CollapsiblePanel className="chat-trace-panel">
        <div className="chat-trace-inner">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

function LineIcon({ status }: { status: TraceStatus }) {
  return (
    <span className="chat-line-icon" aria-hidden="true">
      {status === "running" ? (
        <Spinner size={12} />
      ) : status === "error" ? (
        <span className="chat-line-dot" />
      ) : (
        <Icon icon={Tick02Icon} size={12} />
      )}
    </span>
  )
}

/** One step: status icon, title (with shimmer while running) and a short detail. */
export function ChatTraceLine({
  status = "done",
  detail,
  children,
}: {
  status?: TraceStatus
  detail?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="chat-line" data-status={status}>
      <LineIcon status={status} />
      <span className="chat-line-title">{children}</span>
      {detail != null && <span className="chat-line-detail">{detail}</span>}
    </div>
  )
}

/**
 * The model's reasoning: "Thinking" (open) while it thinks, then "Thought · 2 s"
 * (closed). The user can open and close it; their choice wins.
 */
export function ChatReasoning({
  text,
  running,
  duration,
}: {
  text: string
  running: boolean
  /** Milliseconds, once reasoning is done. */
  duration?: number
}) {
  const [open, setOpen] = useState<boolean>()
  const line = (
    <span className="chat-line" data-status={running ? "running" : "done"}>
      <LineIcon status={running ? "running" : "done"} />
      <span className="chat-line-title">{running ? "Thinking" : "Thought"}</span>
      {!running && duration !== undefined && (
        <span className="chat-line-detail chat-line-detail-near">
          {nb.format(Math.max(1, Math.round(duration / 1000)))} s
        </span>
      )}
      {text && (
        <span className="chat-trace-chev">
          <Icon icon={ArrowRight01Icon} size={12} />
        </span>
      )}
    </span>
  )
  if (!text) return line
  return (
    <Collapsible
      open={open ?? running}
      onOpenChange={setOpen}
      className="chat-reasoning"
    >
      <CollapsibleTrigger className="chat-trace-toggle">
        {line}
      </CollapsibleTrigger>
      <CollapsiblePanel className="chat-trace-panel">
        <div className="chat-trace-inner chat-reasoning-text">{text}</div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

/* ───────────── cards ───────────── */

/**
 * Cards in the conversation: a question, an approval, a column suggestion, a
 * table excerpt. Header (title + short text), body and a footer with
 * actions on the right.
 */
export function ChatCard({ className, ...props }: ComponentProps<"section">) {
  return <section className={cx("chat-card", className)} {...props} />
}
export function ChatCardHeader({
  title,
  kind,
  aside,
  children,
}: {
  title: ReactNode
  /** Small label above the title, e.g. the column type. */
  kind?: ReactNode
  /** On the right of the header, e.g. price or "Question 1 of 2". */
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="chat-card-head">
      {(kind || aside) && (
        <span className="chat-card-kind">
          {kind}
          {aside && <span className="chat-card-aside">{aside}</span>}
        </span>
      )}
      <h3 className="chat-card-title">{title}</h3>
      {children && <p className="chat-card-text">{children}</p>}
    </header>
  )
}
export function ChatCardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("chat-card-body", className)} {...props} />
}
export function ChatCardFooter({
  className,
  ...props
}: ComponentProps<"footer">) {
  return <footer className={cx("chat-card-foot", className)} {...props} />
}

/* ───────────── composer ───────────── */

/**
 * The field at the bottom. Enter sends, Shift+Enter adds a new line. While the reply
 * arrives, the send button becomes a stop button. `children` sit on the left of the bar.
 */
export function ChatPrompt({
  onSubmit,
  onStop,
  busy = false,
  placeholder = "Ask about the table or ask for a column",
  autoFocus,
  className,
  children,
}: {
  onSubmit: (text: string) => void
  onStop?: () => void
  busy?: boolean
  placeholder?: string
  /** Only where the field is the only thing on the page (Agent without a task). */
  autoFocus?: boolean
  className?: string
  children?: ReactNode
}) {
  const [text, setText] = useState("")
  // Focus when the field mounts, instead of autoFocus. Stable, so it doesn't
  // steal focus back on every render.
  const focusOnMount = useCallback((el: HTMLTextAreaElement | null) => {
    el?.focus()
  }, [])
  const submit = () => {
    const t = text.trim()
    if (!t || busy) return
    onSubmit(t)
    setText("")
  }
  return (
    <form
      className={cx("chat-prompt", className)}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Textarea
        className="chat-input"
        aria-label="Message"
        placeholder={placeholder}
        ref={autoFocus ? focusOnMount : undefined}
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
      />
      <div className="chat-prompt-bar">
        {children}
        {busy ? (
          <Tip label="Stop">
            <button
              type="button"
              className="ibtn chat-send"
              aria-label="Stop"
              onClick={onStop}
            >
              <Icon icon={StopIcon} size={14} />
            </button>
          </Tip>
        ) : (
          <Tip label="Send (Enter)">
            <button
              type="submit"
              className="ibtn chat-send"
              data-ready={text.trim() ? "" : undefined}
              aria-label="Send"
              aria-disabled={!text.trim()}
            >
              <Icon icon={ArrowUp02Icon} size={14} />
            </button>
          </Tip>
        )}
      </div>
    </form>
  )
}
