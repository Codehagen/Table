type CrmCell =
  | { state: "sent"; at: string }
  | { state: "unchanged"; at: string }
  | { state: "error"; message: string }
  | { state: "linked" }
type Fail = { ok: false; error: string }

export async function startPush(_input: { workbookSlug: string; rowIds: string[]; provider: string }): Promise<{ ok: true; runId: string; rowCount: number } | Fail> {
  return { ok: false, error: "Sending to a CRM is turned off in the showcase" }
}
type PushRunStatus = {
  id: string
  status: "queued" | "running" | "done" | "failed" | "cancelled"
  rowCount: number
  doneCount: number
  okCount: number
  skippedCount: number
  errorCount: number
  contactErrorCount: number
  error: string | null
  stale: boolean
  errors: { rowId: string; message: string }[]
}
export async function getPushStatus(_runId: string): Promise<PushRunStatus | null> {
  return null
}
export async function getPushRowResults(_runId: string): Promise<{ rowId: string; cell: CrmCell }[]> {
  return []
}
