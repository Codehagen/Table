import { capabilityOf, costOf, type CellOutcome, type CreditState } from "@/lib/credits/catalog"
import { columnOfRun, credits, newRunId, snapshot, spend, wait } from "@/lib/showcase/store"

export type ReserveInput = {
  workbookSlug: string
  columnKey: string
  rowCount: number
  maxCredits?: number | null
  auto?: boolean
}
type Fail = { ok: false; error: string }
type ReserveResult =
  | { ok: true; runId: string; allowed: number; reserved: number; unit: number; credits: CreditState }
  | { ok: false; reason: "insufficient" | "max" | "week"; unit: number; credits: CreditState }

export async function getCredits(): Promise<CreditState> {
  return credits()
}

export async function startEnrichment(input: ReserveInput): Promise<ReserveResult | Fail> {
  await wait(120)
  return {
    ok: true,
    runId: newRunId(input.columnKey),
    allowed: input.rowCount,
    reserved: 0,
    unit: 1,
    credits: credits(),
  }
}

/** Deducts what the cells cost, with the same price rule Signalt's server uses. */
export async function chargeEnrichment(runId: string, outcomes: CellOutcome[]) {
  const prices = snapshot.view.prices.filter(
    (p) => p.capability === capabilityOf[columnOfRun(runId)]
  )
  spend(outcomes.reduce((sum, o) => sum + costOf(o, prices), 0))
  return { ok: true as const, credits: credits() }
}

export async function endEnrichment(_runId: string, _status: "done" | "cancelled") {
  return { ok: true as const, credits: credits() }
}
