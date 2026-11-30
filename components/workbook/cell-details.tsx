"use client"

/* Cell details: value, waterfall trace and raw data. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import { Spinner } from "@/components/ui/spinner"
import {
  Cancel01Icon,
  Clock01Icon,
  RefreshIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover"

import { EnrichmentValue } from "@/components/records/cells"
import {
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/sheet/sheet"

import {
  type TraceRes,
  type Cell,
  type EnrichCol,
  type WRow,
  type Source,
  stateOf,
  stateLabel,
  sourceLabel,
  traceLabel,
  statusOf,
} from "./model"
import { Icon } from "./ui"

export function CellDetails({
  row,
  col,
  cell,
  sources,
  onRerun,
}: {
  row: WRow
  col: EnrichCol
  cell?: Cell
  sources: Source[]
  onRerun: () => void
}) {
  const trace =
    cell?.trace ??
    (col.key === "epost"
      ? sources.map((s) => ({
          src: s.label,
          res: "ikke forsøkt" as TraceRes,
          ms: 0,
          kr: 0,
        }))
      : null)
  return (
    <>
      <SheetHeader>
        <Icon icon={col.icon} size={16} className="wbk-muted" />
        <SheetTitle>
          {col.label} · {row.company.navn || "Untitled"}
        </SheetTitle>
      </SheetHeader>
      <SheetBody>
        <div className="wbk-panel">
          <section className="wbk-box">
            <span className="wbk-caption">Value</span>
            <span className="wbk-value">
              <EnrichmentValue
                state={stateOf[statusOf(cell)]}
                value={cell?.v}
              />
              {statusOf(cell) === "idle" && (
                <span className="enrich-muted">Not run</span>
              )}
            </span>
            {cell?.ms !== undefined && statusOf(cell) !== "run" && (
              <span className="wbk-small">
                {cell.ms} ms · {cell.kr ? `${cell.kr} cr` : "free"}
              </span>
            )}
            {cell?.prev !== undefined && statusOf(cell) === "ok" && (
              <span className="wbk-small">
                Changed from <s>{cell.prev}</s>
              </span>
            )}
          </section>
          {trace && (
            <section>
              <h3 className="wbk-h">Waterfall</h3>
              <div className="wbk-box wbk-box-list">
                {trace.map((t) => (
                  <Popover key={t.src}>
                    <PopoverTrigger className="wbk-trace">
                      <Icon
                        icon={
                          t.res === "treff"
                            ? Tick02Icon
                            : t.res === "ingen treff"
                              ? Cancel01Icon
                              : Clock01Icon
                        }
                        size={13}
                        className={t.res === "treff" ? "wbk-ok" : "wbk-muted"}
                      />
                      <span className="rec-trunc">
                        {sourceLabel(t.src)}{" "}
                        <span className="wbk-muted">{traceLabel[t.res]}</span>
                      </span>
                      <span className="wbk-num wbk-muted">
                        {t.ms ? `${t.ms} ms` : "—"}
                      </span>
                      <span className="wbk-num wbk-muted">{t.kr} cr</span>
                    </PopoverTrigger>
                    <PopoverContent
                      className="rec-pop wbk-trace-pop"
                      side="left"
                      align="start"
                      sideOffset={8}
                    >
                      <span className="wbk-caption">{sourceLabel(t.src)}</span>
                      <span className="wbk-kv">
                        <span>request</span>
                        <span>
                          {row.company.dagligLeder ?? "—"} @{" "}
                          {row.company.domene || "—"}
                        </span>
                      </span>
                      <span className="wbk-kv">
                        <span>response</span>
                        <span>
                          {t.res === "treff" ? (cell?.v ?? "—") : traceLabel[t.res]}
                        </span>
                      </span>
                      <span className="wbk-kv">
                        <span>time</span>
                        <span>{t.ms ? `${t.ms} ms` : "not run"}</span>
                      </span>
                    </PopoverContent>
                  </Popover>
                ))}
              </div>
            </section>
          )}
          <section>
            <h3 className="wbk-h">Raw data</h3>
            <div className="wbk-box wbk-box-list">
              {[
                ["orgnr", row.company.orgnr || "—"],
                ["domain", row.company.domene || "—"],
                ["status", stateLabel[statusOf(cell)]],
                ["source", cell?.src ? sourceLabel(cell.src) : "—"],
                ["value", cell?.v ?? "null"],
              ].map(([k, v]) => (
                <span key={k} className="wbk-kv">
                  <span>{k}</span>
                  <span className="rec-trunc">{v}</span>
                </span>
              ))}
            </div>
          </section>
        </div>
      </SheetBody>
      <SheetFooter>
        <button
          type="button"
          className="wbk-primary"
          aria-disabled={statusOf(cell) === "run"}
          aria-busy={statusOf(cell) === "run"}
          onClick={() => {
            if (statusOf(cell) !== "run") onRerun()
          }}
        >
          {statusOf(cell) === "run" ? (
            <Spinner size={12} />
          ) : (
            <Icon icon={RefreshIcon} size={12} />
          )}
          {statusOf(cell) === "run" ? "Running…" : "Run again"}
        </button>
      </SheetFooter>
    </>
  )
}
