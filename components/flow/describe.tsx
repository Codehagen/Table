"use client"

/*
 * "Describe what should happen": one sentence becomes a flow. The field is the one
 * from Find leads, the trace below is the one from the chat (ChatTrace). Interpreting
 * is done by whoever uses the component:
 *
 *   <FlowDescribe
 *     onDescribe={async (text) => {
 *       const r = await makeFlow(text)          // null: understood nothing
 *       return r && { started: "New CEO", where: "in Oslo", steps: 3, notes: [] }
 *     }}
 *     onUndo={() => undo()}
 *   />
 *
 * While the promise is pending: a spinner in the field and "Building the flow". Then
 * three finished lines with what was set up, and the notes below. The space below
 * the field is reserved, so what's underneath doesn't jump.
 */

import {
  ArrowTurnBackwardIcon,
  PencilEdit02Icon,
} from "@hugeicons/core-free-icons"
import { Textarea } from "@ui-sdk/react/textarea"
import { useEffect, useId, useRef, useState, type ComponentProps } from "react"

import { ChatTrace, ChatTraceLine } from "@/components/chat/chat"
import { Spinner } from "@/components/ui/spinner"
import { Icon, Tip } from "@/components/workbook/ui"

import { cx } from "./card"

import "./flow.css"

export type FlowDescribeResult = {
  /** What starts the flow, in plain words, or null if none was found. */
  started: string | null
  /** Which companies, in plain words, or null for all. */
  where: string | null
  /** Number of steps that were set up. */
  steps: number
  /** What was added or not understood, one sentence each. */
  notes: string[]
}

/*
 * `text` is what the user sees. `query` is what gets interpreted: the word lists in
 * lib/workbook/flow-read.ts are Norwegian, so the example is sent in Norwegian.
 */
const EXAMPLES = [
  {
    text: "New CEO in Oslo: find email and send to HubSpot",
    query: "Ny leder i Oslo: finn e-post og send til HubSpot",
  },
  {
    text: "Construction firm hiring: notify in Slack",
    query: "Byggefirma som ansetter: varsle i Slack",
  },
  {
    text: "IT in Troms that's growing: check if they fit, notify me",
    query: "IT i Troms som vokser: sjekk om de passer, varsle meg",
  },
]

/** An example the user picked is sent as its query; anything else as typed. */
const queryFor = (typed: string) =>
  EXAMPLES.find((e) => e.text === typed)?.query ?? typed

type State =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "miss"; text: string }
  | { kind: "failed" }
  | { kind: "done"; result: FlowDescribeResult }

export function FlowDescribe({
  onDescribe,
  onUndo,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** Turns the text into a flow. null: understood nothing, the flow is left alone. */
  onDescribe: (text: string) => Promise<FlowDescribeResult | null>
  /** Gives "Undo" after the flow is built. */
  onUndo?: () => void
}) {
  const id = useId()
  const [text, setText] = useState("")
  const [focused, setFocused] = useState(false)
  const [nth, setNth] = useState(0)
  const [state, setState] = useState<State>({ kind: "idle" })
  // A new attempt makes the answer to the previous one stale.
  const run = useRef(0)
  useEffect(() => () => void run.current++, [])
  const example = EXAMPLES[nth % EXAMPLES.length]!
  const ready = text.trim().length > 0
  const busy = state.kind === "busy"

  const submit = async () => {
    const shown = text.trim() || example.text
    if (!text.trim()) setText(example.text)
    const mine = ++run.current
    setState({ kind: "busy" })
    try {
      const result = await onDescribe(queryFor(shown))
      if (run.current !== mine) return
      setState(result ? { kind: "done", result } : { kind: "miss", text: shown })
    } catch {
      if (run.current === mine) setState({ kind: "failed" })
    }
  }

  return (
    <div className={cx("flow-ask", className)} {...props}>
      <form
        className="flow-ask-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) void submit()
        }}
      >
        <label htmlFor={id} className="flow-sr">
          Describe what should happen
        </label>
        <Icon icon={PencilEdit02Icon} size={13} className="flow-ask-icon" />
        {/* Two lines: a full sentence fits. Enter builds the flow,
            Shift+Enter adds a new line. */}
        <Textarea
          id={id}
          rows={2}
          className="flow-ask-input"
          placeholder={
            focused ? `E.g. ${example.text}` : "Describe what should happen"
          }
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (state.kind === "miss" || state.kind === "failed")
              setState({ kind: "idle" })
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            setNth((n) => n + 1)
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing)
              return
            e.preventDefault()
            if (!busy) void submit()
          }}
          enterKeyHint="go"
          maxLength={300}
          autoComplete="off"
          // Place names and company names aren't typos.
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
        />
        <span className="flow-ask-end">
          {busy ? (
            <Spinner size={13} aria-label="Building the flow" />
          ) : ready || focused ? (
            <Tip
              label={ready ? "Build the flow (Enter)" : "Use the example (Enter)"}
            >
              <button
                type="submit"
                className="flow-ask-go"
                data-quiet={ready ? undefined : ""}
                aria-label={ready ? "Build the flow" : "Use the example"}
                // Don't take focus from the field: the example would change before the click.
                onMouseDown={(e) => e.preventDefault()}
              >
                <Icon icon={ArrowTurnBackwardIcon} size={12} />
              </button>
            </Tip>
          ) : null}
        </span>
      </form>

      {/* The space is always there, so what's below doesn't move. */}
      <div className="flow-told" aria-live="polite">
        {state.kind === "busy" ? (
          <ChatTrace>
            <ChatTraceLine status="running">Building the flow</ChatTraceLine>
          </ChatTrace>
        ) : state.kind === "miss" ? (
          <p>
            Couldn’t find a flow in{" "}
            <span className="flow-ask-ignored">“{state.text}”</span>. Say what
            should start it and what should happen, for example “
            {EXAMPLES[0]!.text}”.
          </p>
        ) : state.kind === "failed" ? (
          <p>Couldn’t build the flow. Try again in a moment.</p>
        ) : state.kind === "done" ? (
          <Told
            result={state.result}
            onUndo={
              onUndo &&
              (() => {
                onUndo()
                setState({ kind: "idle" })
              })
            }
          />
        ) : (
          <p>
            Say it in your own words, and we’ll set up the steps. You can change
            everything after.
          </p>
        )}
      </div>
    </div>
  )
}

function Told({
  result: r,
  onUndo,
}: {
  result: FlowDescribeResult
  onUndo?: () => void
}) {
  const notes = r.notes.filter(Boolean)
  return (
    <>
      <ChatTrace>
        {/* Without a signal the flow is still valid: the steps apply to rows
            added to the table. It's not an error. */}
        <ChatTraceLine
          status="done"
          detail={r.started ?? "New rows in the table"}
        >
          Starts on
        </ChatTraceLine>
        {r.started && (
          <ChatTraceLine status="done" detail={r.where ?? "All companies"}>
            At
          </ChatTraceLine>
        )}
        <ChatTraceLine
          status={r.steps ? "done" : "error"}
          detail={
            r.steps
              ? `${r.steps} ${r.steps === 1 ? "step" : "steps"}`
              : 'Found none. Add with "+".'
          }
        >
          Set up
        </ChatTraceLine>
      </ChatTrace>
      {notes.length > 0 && (
        <p className="flow-notes" title={notes.join(" ")}>
          {notes.join(" ")}
        </p>
      )}
      {onUndo && (
        <button type="button" className="flow-undo" onClick={onUndo}>
          Undo
        </button>
      )}
    </>
  )
}
