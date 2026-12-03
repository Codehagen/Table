"use client"

import {
  createMCPClient,
  Experimental_WebMCPTransport as WebMCPTransport,
  type Experimental_WebMCPModelContext,
  type MCPClient,
} from "@ai-sdk/mcp"
import { useChat } from "@ai-sdk/react"
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai"
import { useEffect, useRef, useState } from "react"

import type { WebMCPModelContext } from "@/lib/webmcp/use-table-webmcp"

import "./agent-chat.css"

const PROMPT = "Vis bare selskaper i Oslo, sortert på omsetning"

type ToolDef = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: { readOnlyHint?: boolean }
}

export function AgentChat({
  variant,
  webmcp,
  generation,
  definitions,
  callTool,
  modelContext,
}: {
  /** Side column on the component demo, or a floating dock on the workbook. */
  variant: "panel" | "dock"
  webmcp: boolean
  generation: number
  definitions: () => ToolDef[]
  callTool: (name: string, input: unknown) => Promise<unknown>
  modelContext: () => WebMCPModelContext | null
}) {
  const [open, setOpen] = useState(variant === "panel")
  const [input, setInput] = useState("")
  const clientRef = useRef<MCPClient | null>(null)
  const definitionsRef = useRef(definitions)
  const callToolRef = useRef(callTool)
  definitionsRef.current = definitions
  callToolRef.current = callTool

  useEffect(() => {
    const context = modelContext()
    if (!context?.getTools || !context.executeTool) return
    let client: MCPClient | undefined
    let cancelled = false
    ;(async () => {
      try {
        client = await createMCPClient({
          transport: new WebMCPTransport({
            // The page's modelContext is the browser's WebMCP object.
            modelContext: context as Experimental_WebMCPModelContext,
          }),
        })
      } catch (error) {
        console.error("WebMCP client failed", error)
        return
      }
      if (cancelled) {
        await client.close()
        return
      }
      clientRef.current = client
    })()
    return () => {
      cancelled = true
      clientRef.current = null
      void client?.close()
    }
  }, [generation, modelContext])

  const { messages, sendMessage, status, stop, error, addToolOutput } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/agent",
      prepareSendMessagesRequest: async ({ messages: history }) => {
        const client = clientRef.current
        const tools = client
          ? (await client.listTools()).tools
          : definitionsRef.current()
        return { body: { messages: history, tools } }
      },
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      const call = toolCall as {
        dynamic?: boolean
        toolName?: string
        toolCallId: string
        input?: unknown
      }
      if (call.dynamic === false || !call.toolName) return
      const client = clientRef.current
      try {
        const output = client
          ? await client.callTool({
              name: call.toolName,
              arguments:
                call.input && typeof call.input === "object"
                  ? (call.input as Record<string, unknown>)
                  : {},
            })
          : await callToolRef.current(call.toolName, call.input ?? {})
        addToolOutput({
          tool: call.toolName,
          toolCallId: call.toolCallId,
          output,
        })
      } catch (cause) {
        addToolOutput({
          tool: call.toolName,
          toolCallId: call.toolCallId,
          state: "output-error",
          errorText: cause instanceof Error ? cause.message : String(cause),
        })
      }
    },
  })

  const busy = status === "submitted" || status === "streaming"
  const ask = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    void sendMessage({ text: trimmed })
    setInput("")
  }

  if (variant === "dock" && !open) {
    return (
      <button
        type="button"
        className="agent-launch"
        onClick={() => setOpen(true)}
      >
        Ask the table
      </button>
    )
  }

  return (
    <section
      className={variant === "dock" ? "agent-chat agent-dock" : "agent-chat"}
      aria-label="Table agent"
    >
      <header className="agent-head">
        <div>
          <p className="agent-title">Table agent</p>
          <p className="agent-status">
            {webmcp
              ? "Browser agents can call the table tools on this page."
              : "Tools are registered for browsers with WebMCP. This chat drives the same tools."}
          </p>
        </div>
        {variant === "dock" && (
          <button
            type="button"
            className="agent-close"
            aria-label="Close table agent"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        )}
      </header>
      <div className="agent-log" aria-live="polite">
        {messages.length === 0 && (
          <p className="agent-hint">
            Try the filmed request, or ask in your own words. The table updates
            as the tools run.
          </p>
        )}
        {messages.map((message) => (
          <div key={message.id} className={`agent-msg agent-${message.role}`}>
            {message.parts.map((part, index) => {
              if (part.type === "text" && part.text)
                return <p key={index}>{part.text}</p>
              if (part.type === "dynamic-tool")
                return (
                  <p key={part.toolCallId} className="agent-tool">
                    {label(part.toolName, part.state)}
                  </p>
                )
              return null
            })}
          </div>
        ))}
        {error && <p className="agent-error">{error.message}</p>}
      </div>
      <button
        type="button"
        className="agent-suggest"
        disabled={busy}
        onClick={() => ask(PROMPT)}
      >
        {PROMPT}
      </button>
      <form
        className="agent-form"
        onSubmit={(event) => {
          event.preventDefault()
          ask(input)
        }}
      >
        <input
          aria-label="Message the table agent"
          value={input}
          placeholder="Filter, sort, or add a row"
          onChange={(event) => setInput(event.target.value)}
        />
        {busy ? (
          <button type="button" onClick={() => stop()}>
            Stop
          </button>
        ) : (
          <button type="submit" disabled={!input.trim()}>
            Send
          </button>
        )}
      </form>
    </section>
  )
}

function label(name: string, state: string) {
  const doing =
    state === "output-available"
      ? "done"
      : state === "output-error"
        ? "failed"
        : "running"
  const text: Record<string, string> = {
    get_table_state: "Read the table",
    set_filters: "Updated filters",
    set_sort: "Updated sort",
    clear_filters_and_sort: "Cleared filters and sort",
    add_row: "Added a row",
  }
  return `${text[name] ?? name} · ${doing}`
}
