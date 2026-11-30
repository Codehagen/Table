"use client"

/*
 * "Send to HubSpot" from the workbook. Starts a push on the server
 * (lib/integrations/actions.ts), follows it until it's done, and reports
 * the outcome in the workbook's message area.
 *
 *   const push = useCrmPush(slug, showToast)
 *   <ToolbarButton onClick={() => push.send(dest, selection)}>Send to {dest.label}</ToolbarButton>
 */

import { useEffect, useRef, useState } from "react"

import { getPushStatus, startPush } from "@/lib/integrations/actions"
import type { CrmProvider as Provider } from "@/lib/integrations/connector"

export type Destination = { provider: Provider; label: string }

export type PushProgress = {
  provider: Provider
  label: string
  total: number
  done: number
}

const POLL_MS = 1500
/** We don't follow a push longer than this: it's no longer alive. */
const GIVE_UP_MS = 30 * 60_000
/** This many empty responses in a row before we give up. */
const MAX_NULLS = 3
const n = (x: number) => x.toLocaleString("en-US")

export function useCrmPush(slug: string, showToast: (m: string) => void) {
  const [progress, setProgress] = useState<PushProgress | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  /**
   * `onDone` is called when the push is over (done, failed or given up) with
   * the run's id, or with null when it never started. The action column
   * uses it to fill the cells.
   */
  type Done = (runId: string | null) => void

  const follow = (
    runId: string,
    dest: Destination,
    total: number,
    onDone?: Done
  ) => {
    const startedAt = Date.now()
    let nulls = 0
    // Without this we'd poll forever when the run is dead or gone.
    const giveUp = () => {
      setProgress(null)
      showToast(`The push to ${dest.label} isn't responding. Try again.`)
      onDone?.(runId)
    }
    const tick = async () => {
      if (!alive.current) return
      const s = await getPushStatus(runId).catch(() => null)
      if (!alive.current) return
      if (!s) {
        if (++nulls >= MAX_NULLS || Date.now() - startedAt > GIVE_UP_MS)
          return giveUp()
        timer.current = setTimeout(tick, POLL_MS * 2)
        return
      }
      nulls = 0
      if (s.status === "queued" || s.status === "running") {
        if (s.stale || Date.now() - startedAt > GIVE_UP_MS) return giveUp()
        setProgress({ ...dest, total, done: s.doneCount })
        timer.current = setTimeout(tick, POLL_MS)
        return
      }
      setProgress(null)
      onDone?.(runId)
      if (s.status === "failed") {
        showToast(
          `The push to ${dest.label} stopped: ${s.error ?? "unknown error"}`
        )
        return
      }
      const parts = [`${n(s.okCount)} sent to ${dest.label}`]
      if (s.skippedCount)
        parts.push(`${n(s.skippedCount)} unchanged or skipped`)
      if (s.errorCount) parts.push(`${n(s.errorCount)} failed`)
      if (s.contactErrorCount)
        parts.push(`${n(s.contactErrorCount)} contacts weren't sent`)
      showToast(parts.join(", "))
    }
    timer.current = setTimeout(tick, POLL_MS)
  }

  const send = async (dest: Destination, rowIds: string[], onDone?: Done) => {
    if (progress) {
      showToast(`A push to ${progress.label} is already running`)
      onDone?.(null)
      return
    }
    if (rowIds.length === 0) return onDone?.(null)
    setProgress({ ...dest, total: rowIds.length, done: 0 })
    const r = await startPush({
      workbookSlug: slug,
      rowIds,
      provider: dest.provider,
    }).catch(() => ({
      ok: false as const,
      error: "Couldn't start the push. Check your connection.",
    }))
    if (!r.ok) {
      setProgress(null)
      showToast(r.error)
      onDone?.(null)
      return
    }
    setProgress({ ...dest, total: r.rowCount, done: 0 })
    showToast(
      `Sending ${n(r.rowCount)} ${r.rowCount === 1 ? "row" : "rows"} to ${dest.label}`
    )
    follow(r.runId, dest, r.rowCount, onDone)
  }

  return { progress, send }
}
