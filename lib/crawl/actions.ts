import { credits, hash, rowById, spend, wait } from "@/lib/showcase/store"

type CrawlCell = {
  status: "ok" | "none" | "err"
  value?: string | null
  pageUrl?: string | null
  ms?: number | null
  credits: number
  trace?: { source: string; result: "hit" | "miss" | "skipped"; ms: number; credits: number }[] | null
}
type Credits = ReturnType<typeof credits>
type Crawled =
  | { ok: true; cell: CrawlCell; credits: Credits }
  | { ok: true; queued: true }
  | { ok: false; error: string }

/**
 * One row's website. Signalt crawls the site for a contact address; the showcase
 * "finds" one on the company's contact page after a realistic wait.
 */
export async function crawlWebsiteRow(_runId: string, rowId: string): Promise<Crawled> {
  const row = rowById(rowId)
  const domain = row?.company.domene
  const ms = 1400 + (hash(rowId + "crawl") % 2200)
  await wait(ms)
  if (!domain || hash(rowId + "site") % 9 === 0)
    return {
      ok: true,
      cell: {
        status: "none",
        ms,
        credits: 0,
        trace: [{ source: "lokal", result: "miss", ms: 40, credits: 0 }],
      },
      credits: credits(),
    }
  const page = `https://www.${domain}/contact`
  spend(2)
  return {
    ok: true,
    cell: {
      status: "ok",
      value: `post@${domain}`,
      pageUrl: page,
      ms,
      credits: 2,
      trace: [
        { source: "lokal", result: "miss", ms: 40, credits: 0 },
        { source: page, result: "hit", ms: ms - 40, credits: 2 },
      ],
    },
    credits: credits(),
  }
}

export async function readQueuedCrawl(
  _runId: string
): Promise<
  | { ok: true; state: "pending" }
  | { ok: true; state: "done"; cell: CrawlCell; credits: Credits }
  | { ok: true; state: "failed"; error: string }
  | { ok: false; error: string }
> {
  return { ok: true, state: "failed", error: "Not available in the showcase" }
}
