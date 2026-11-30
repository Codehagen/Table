import type { createChat } from "@shadcn/helpers/ai-sdk"
import type { ChatTransport, UIMessage } from "ai"

/*
 * Shared by the mock conversations (useChat without a model, via @shadcn/helpers/ai-sdk).
 * Swap for a real transport (/api/chat) once the model is wired up.
 */

type Script<M extends UIMessage> = ReturnType<typeof createChat<M>>

/**
 * Transport for a mock conversation, with chained pauses (question → approval
 * → answer in the same message). @shadcn/helpers 0.3.0 finds the continuation from
 * the message ID, but continuations are merged into the first reply message,
 * so it always picks the first one again. Here the request points to the next
 * continuation (IDs are sequential: one per `step-start` in the message), and
 * the message is sent with the ID of the waiting turn, so the answer to the pause is read.
 */
export function mockTransport<M extends UIMessage>(
  script: Script<M>,
  options: { delayMs?: number; fallback: string }
): ChatTransport<M> {
  const inner = script.transport(options) as unknown as ChatTransport<M>
  return {
    ...inner,
    sendMessages: (o) => {
      const last = o.messages.at(-1)
      const m = last && /^(.*-)(\d+)$/.exec(last.id)
      if (last?.role !== "assistant" || o.trigger !== "submit-message" || !m)
        return inner.sendMessages(o)
      const done = last.parts.filter((p) => p.type === "step-start").length
      const base = Number(m[2])
      return inner.sendMessages({
        ...o,
        trigger: "regenerate-message",
        messageId: `${m[1]}${base + done + 1}`,
        messages: [
          ...o.messages.slice(0, -1),
          { ...last, id: `${m[1]}${base + done}` },
        ],
      })
    },
  }
}

/**
 * True when the user just answered a question in the last step. Used in
 * `sendAutomaticallyWhen` instead of "all tools done": read-only tools
 * finish immediately, and the conversation would then send itself in a loop.
 */
export function answeredQuestion(
  messages: UIMessage[],
  type = "tool-spor"
): boolean {
  const last = messages.at(-1)
  if (last?.role !== "assistant") return false
  const step = last.parts.map((p) => p.type).lastIndexOf("step-start")
  return last.parts
    .slice(step + 1)
    .some(
      (p) => p.type === type && "state" in p && p.state === "output-available"
    )
}
