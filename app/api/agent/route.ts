import { createMCPTools, MCPClientError } from "@ai-sdk/mcp"
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"

import { AGENT_INSTRUCTIONS } from "@/lib/webmcp/table-agent"

export const maxDuration = 60

const MODEL = process.env.AI_GATEWAY_MODEL || "openai/gpt-6-astra"

/**
 * The model runs here. Tool calls are executed in the browser, against the
 * open table, so the definitions have no server-side execute function.
 */
export async function POST(request: Request) {
  let body: { messages?: unknown; tools?: unknown }
  try {
    body = await request.json()
  } catch {
    return text("Invalid JSON", 400)
  }

  const definitions = body.tools
  if (!Array.isArray(definitions) || definitions.length === 0 || definitions.length > 32)
    return text("Invalid browser tool definitions", 400)

  let tools: ReturnType<typeof createMCPTools>
  try {
    tools = createMCPTools(definitions)
  } catch (error) {
    if (MCPClientError.isInstance(error)) return text("Invalid browser tool definitions", 400)
    throw error
  }

  const validated = await safeValidateUIMessages({
    messages: body.messages,
    tools,
  })
  if (!validated.success) return text("Invalid messages", 400)
  const messages = validated.data
  if (messages.length > 40 || messages.some(blocked))
    return text("Only text and table tool results are supported.", 400)

  if (
    !process.env.AI_GATEWAY_API_KEY &&
    !process.env.VERCEL_OIDC_TOKEN &&
    !process.env.VERCEL
  ) {
    return text(
      "The table agent could not reach the model. Set AI_GATEWAY_API_KEY for local dev, or deploy on Vercel with AI Gateway.",
      503
    )
  }

  try {
    const result = streamText({
      model: MODEL,
      instructions: AGENT_INSTRUCTIONS,
      messages: await convertToModelMessages(messages, { tools }),
      tools,
      abortSignal: request.signal,
    })
    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream, tools }),
    })
  } catch (error) {
    console.error(error)
    return text(
      "The table agent could not reach the model. Set AI_GATEWAY_API_KEY for local dev, or deploy on Vercel with AI Gateway.",
      500
    )
  }
}

function text(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { "cache-control": "no-store" },
  })
}

function blocked(message: UIMessage) {
  if (message.role !== "user" && message.role !== "assistant") return true
  return message.parts.some((part) => {
    if (part.type === "text") return false
    if (message.role !== "assistant") return true
    return part.type !== "step-start" && part.type !== "dynamic-tool"
  })
}
