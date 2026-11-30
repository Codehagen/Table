import { initialSources, resolve, type WRow } from "@/components/workbook/model"
import { columnOfRun, credits, rowById, spend, wait } from "@/lib/showcase/store"

type Trace = { source: string; result: "hit" | "miss" | "skipped"; ms: number; credits: number }
type RegisterCell = {
  rowId: string
  status: "ok" | "none" | "err"
  value?: string | null
  source?: string | null
  ms?: number | null
  credits: number
  trace?: Trace[] | null
}

/**
 * Register columns (CEO, industry, employees…) for rows that are already reserved.
 * Signalt asks the Brønnøysund register; the showcase answers from the row's company data.
 */
export async function enrichRegisterRows(
  runId: string,
  rowIds: string[]
): Promise<
  | { ok: true; cells: RegisterCell[]; credits: ReturnType<typeof credits> }
  | { ok: false; error: string }
> {
  const key = columnOfRun(runId)
  const cells = rowIds.map((rowId): RegisterCell => {
    const row = rowById(rowId)
    if (!row) return { rowId, status: "none", source: "Brreg", ms: 300, credits: 0 }
    const c = resolve(row as unknown as WRow, key, initialSources, true)
    return {
      rowId,
      status: c.s === "ok" ? "ok" : c.s === "err" ? "err" : "none",
      value: c.v ?? null,
      source: c.src ?? "Brreg",
      ms: c.ms ?? 300,
      credits: c.kr ?? 0,
      trace: null,
    }
  })
  await wait(Math.max(...cells.map((c) => c.ms ?? 300), 400))
  spend(cells.reduce((sum, c) => sum + c.credits, 0))
  return { ok: true, cells, credits: credits() }
}
