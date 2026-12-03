"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import {
  createTableTools,
  toolDefinitions,
  type TableController,
  type TableTool,
} from "./table-agent"

type ModelContext = {
  registerTool: (
    tool: {
      name: string
      description: string
      inputSchema: object
      annotations?: { readOnlyHint?: boolean }
      execute: (input: Record<string, unknown>) => unknown
    },
    options?: { signal?: AbortSignal }
  ) => Promise<unknown>
  getTools?: () => Promise<unknown[]>
  executeTool?: (
    tool: unknown,
    args?: object,
    options?: { signal?: AbortSignal }
  ) => Promise<string>
}

export type WebMCPModelContext = ModelContext

function readModelContext(): ModelContext | null {
  if (typeof document === "undefined") return null
  const fromDocument = (document as Document & { modelContext?: ModelContext })
    .modelContext
  if (fromDocument?.registerTool) return fromDocument
  const fromNavigator = (navigator as Navigator & { modelContext?: ModelContext })
    .modelContext
  if (fromNavigator?.registerTool) return fromNavigator
  return null
}

export function useTableWebMCP(controller: TableController) {
  const ref = useRef(controller)
  ref.current = controller
  const [webmcp, setWebmcp] = useState(false)
  const [generation, setGeneration] = useState(0)

  const signature = controller.columns
    .map(
      (column) =>
        `${column.id}:${column.header}:${(column.aliases ?? []).join(",")}:${(column.values ?? []).join(",")}`
    )
    .join("|")

  const callTool = useCallback(async (name: string, input: unknown) => {
    const tool = createTableTools(() => ref.current).find((item) => item.name === name)
    if (!tool) return { ok: false, error: `Unknown tool "${name}".` }
    return tool.execute(input)
  }, [])

  const definitions = useCallback(
    () => toolDefinitions(createTableTools(() => ref.current)),
    [signature]
  )

  useEffect(() => {
    const agent = window as Window & {
      __tableAgent?: { callTool: typeof callTool }
    }
    agent.__tableAgent = { callTool }
    return () => {
      if (agent.__tableAgent?.callTool === callTool) delete agent.__tableAgent
    }
  }, [callTool])

  useEffect(() => {
    const modelContext = readModelContext()
    if (!modelContext) {
      setWebmcp(false)
      setGeneration((n) => n + 1)
      return
    }
    const registration = new AbortController()
    const tools: TableTool[] = createTableTools(() => ref.current)
    let cancelled = false
    ;(async () => {
      try {
        for (const tool of tools) {
          if (registration.signal.aborted) return
          await modelContext.registerTool(
            {
              name: tool.name,
              description: tool.description,
              inputSchema: tool.inputSchema,
              annotations: tool.annotations,
              execute: (input) => tool.execute(input),
            },
            { signal: registration.signal }
          )
        }
        if (!cancelled) setWebmcp(true)
      } catch (error) {
        if (!cancelled) {
          setWebmcp(false)
          console.error("WebMCP registration failed", error)
        }
      } finally {
        if (!cancelled) setGeneration((n) => n + 1)
      }
    })()
    return () => {
      cancelled = true
      registration.abort()
    }
  }, [signature])

  return {
    callTool,
    definitions,
    webmcp,
    /** Bumps after tools are registered, so a chat can connect to modelContext. */
    generation,
    modelContext: readModelContext,
  }
}

/** Brings the sorted column into view so the arrow and values are on screen. */
export function useScrollSortedColumn(
  sort: { columnId: string; direction: string } | null
) {
  const columnId = sort?.columnId ?? null
  const direction = sort?.direction ?? null
  useEffect(() => {
    if (!columnId) return
    const cell = document.querySelector<HTMLElement>(
      `[data-table-agent] [data-col="${CSS.escape(columnId)}"]`
    )
    cell?.scrollIntoView({ inline: "center", block: "nearest" })
  }, [columnId, direction])
}
