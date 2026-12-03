"use client"

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * "Website contact" is fetched on the server, one row at a time.
 * Industry, employees, roles and financials are fetched on the server too.
 * The other columns are still simulated. Credits are charged via useCredits().
 */

import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  BubbleChatIcon,
  Building03Icon,
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkSquare02Icon,
  CloudUploadIcon,
  Copy01Icon,
  DatabaseSync01Icon,
  Delete02Icon,
  Download04Icon,
  FunctionIcon,
  GitMergeIcon,
  HashtagIcon,
  Layers01Icon,
  Link01Icon,
  Mail01Icon,
  Money03Icon,
  PlayIcon,
  Radar01Icon,
  RefreshIcon,
  SearchList01Icon,
  FilterHorizontalIcon,
  Location01Icon,
  Tag01Icon,
  Tick02Icon,
  TextIcon,
} from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input"
import { Popover, PopoverContent } from "@ui-sdk/react/popover"
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog"
import { ToolbarButton, ToolbarSeparator } from "@ui-sdk/react/toolbar"
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react"

import NumberFlow from "@number-flow/react"
import { useRouter } from "next/navigation"
import { useBreadcrumbTail } from "@/components/app-shell/breadcrumbs"
import { Spinner } from "@/components/ui/spinner"
import {
  TablePage,
  TablePageActionBar,
  TablePageStage,
} from "@/components/page/table-page"
import { useCredits } from "@/components/app-shell/credits"
import { enrichRegisterRows } from "@/lib/bedrifty/actions"
import { crawlWebsiteRow, readQueuedCrawl } from "@/lib/crawl/actions"
import {
  chargeEnrichment,
  endEnrichment,
  getCredits,
  startEnrichment,
} from "@/lib/credits/actions"
import {
  capabilityOf,
  costOf,
  isRegisterColumn,
  unitPrice,
  type CellOutcome,
} from "@/lib/credits/catalog"
import {
  addColumn as addColumnAction,
  addRows as addRowsAction,
  deleteRows as deleteRowsAction,
  getCompanyDetails,
  saveColumnLayout,
  setColumnAutoRun,
  setColumnRunIf,
  updateRowField,
  type CompanyDetails,
  type RowField,
} from "@/lib/data/workbook-actions"
import type { WorkbookView } from "@/lib/data/workbook-view"
import { AUTO_RUN_WEEKLY, type AutoRun } from "@/lib/workbook/auto-run"
import type { RunIf } from "@/lib/workbook/run-if"
import {
  crmKey,
  crmProviderOf,
  type CrmProvider,
} from "@/lib/workbook/crm-column"
import { getPushRowResults } from "@/lib/integrations/actions"
import { FilterEditor } from "@/components/records/record-table/filters"
import {
  matches,
  opLabel,
  valueless,
} from "@/components/records/record-table/logic"
import { markSignalNotificationsRead } from "@/lib/data/notification-actions"
import { EnrichmentValue, FreshTint } from "@/components/records/cells"
import { CompanyLogo } from "@/components/records/company-logo"
import {
  CompanySheetContent,
  faseTone,
  type CompanyField,
} from "@/components/records/company-sheet"
import {
  RecordTable,
  type ColumnFilter,
  type RecordColumn,
  type RowMenuTarget,
  type SortState,
} from "@/components/records/record-table/record-table"
import { AgentChat } from "@/components/webmcp/agent-chat"
import {
  visibleRows,
  type AgentColumn,
  type AgentFilter,
  type AgentRow,
  type AgentSort,
} from "@/lib/webmcp/table-agent"
import {
  useScrollSortedColumn,
  useTableWebMCP,
} from "@/lib/webmcp/use-table-webmcp"
import { Sheet, SheetTab, SheetTabPanel } from "@/components/sheet/sheet"
import { faser, nok, type Company } from "@/lib/demo/companies"
import { sync } from "@/lib/demo/sync"
import { prefersTouch, quietInput } from "@/lib/hooks/touch"

import {
  type EnrichCol,
  type InputCol,
  type WRow,
  type Source,
  stateOf,
  statusOf,
  filled,
  baseEnrich,
  catalog,
  initialSources,
  resolve,
  repeatRows,
  toEnrichCol,
  iconFor,
  outcomeOf,
  traceResult,
  emptyCompany,
  sourceLabel,
  type Cell,
} from "./model"
import { BASE } from "@/components/app-shell/nav"
import { lookalikeSearch } from "@/lib/search/lookalike"

import { Icon, Tip, Coverage, type ColumnRun } from "./ui"
import { BottomBar } from "./bottom-bar"
import { useCrmPush, type Destination } from "./crm-push"
import { CellDetails } from "./cell-details"
import { AssistantPanel, type AsstAction } from "./assistant/assistant"
import { ChatLayout, ChatOpenProvider } from "./assistant/open-state"
import {
  FlowLine,
  FlowPanel,
  type FlowDescribeResult,
} from "@/components/flow/flow"
import { toast as appToast } from "@/components/app-shell/toasts"
import { applyFlowPlan } from "@/lib/data/flow-actions"
import { describeFilters, parseFilters } from "@/lib/search/filters"
import { signalKindLabel } from "@/lib/signals/kinds"
import {
  brokenConditions,
  flowCandidates,
  flowSteps,
  reorderColumns,
} from "@/lib/workbook/flow"
import {
  isEmptyPlan,
  readFlow,
  sendsOut,
  type FlowPlan,
} from "@/lib/workbook/flow-read"
import { FLOW_TEMPLATES } from "@/lib/workbook/flow-templates"
import type { Ctx } from "./assistant/script"
import { EnrichmentList } from "./enrichment-panel"
import { SignalSource } from "./signal-source"
import { WorkbookToolbar } from "./toolbar"
import { WaterfallConfig } from "./waterfall-config"
import "./workbook.css"

/** The types a custom column can have. The name is saved as the column's data type. */
const INPUT_TYPES = [
  ["Tekst", TextIcon],
  ["Tall", HashtagIcon],
  ["Valuta", Money03Icon],
  ["Dato", Calendar03Icon],
  ["URL", Link01Icon],
  ["E-post", Mail01Icon],
  ["Avkrysning", CheckmarkSquare02Icon],
  ["Velg", Tag01Icon],
] as const

/** Display names for the saved data types above. */
const inputTypeLabel: Record<(typeof INPUT_TYPES)[number][0], string> = {
  Tekst: "Text",
  Tall: "Number",
  Valuta: "Currency",
  Dato: "Date",
  URL: "URL",
  "E-post": "Email",
  Avkrysning: "Checkbox",
  Velg: "Select",
}

const inputIcon = (type?: string) =>
  INPUT_TYPES.find(([l]) => l === type)?.[1] ?? TextIcon

/* ───────────── main component ───────────── */

type View = "standard" | "mangler" | "klar" | "signaler"
type Panel =
  | { view: "record"; rowId: string }
  | { view: "cell"; rowId: string; key: string }
  | { view: "list" }
  | { view: "config" }

/** A run in progress. cancel() stops in the browser and releases on the server. */
type ActiveRun = { cancel: () => void }

/** Polls the worker for a while. After that the run is left alone, so we don't end the reservation. */
async function waitForQueuedCrawl(runId: string, isStopped: () => boolean) {
  const deadline = Date.now() + 3 * 60_000
  while (Date.now() < deadline) {
    if (isStopped()) return null
    const res = await readQueuedCrawl(runId).catch(() => null)
    if (!res) {
      return { ok: false as const, error: "Couldn't reach the server" }
    }
    if (!res.ok || res.state !== "pending") return res
    await new Promise((done) => setTimeout(done, 2_000))
  }
  return { ok: true as const, state: "pending" as const }
}

export type WorkbookProps = {
  /** The workbook from the database: rows, cells, columns and price list. */
  data: WorkbookView
  /** The CRMs the workspace is connected to, for "Send to …". */
  destinations?: Destination[]
  /** Open the "Runs itself" panel right away (the link from Sequences). */
  defaultFlowOpen?: boolean
  /** Development: repeat the rows up to this count to test virtualization. */
  rowCount?: number
}

/** "Nov 28". */
const signalDatoFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Oslo",
  day: "numeric",
  month: "short",
})
/** "Nov 28" */
const signalDato = (iso: string) => signalDatoFmt.format(new Date(iso))

/** "Good fit? contains Yes". `headers`: column names by id. */
function runIfText(cond: RunIf, headers: Map<string, string>) {
  const name = headers.get(cond.column) ?? cond.column
  return valueless.has(cond.operator)
    ? `${name} ${opLabel[cond.operator]}`
    : `${name} ${opLabel[cond.operator]} ${cond.value}`
}

/** "1 row", "12 rows". */
const antallRader = (n: number) => `${n} ${n === 1 ? "row" : "rows"}`

export function Workbook({
  data,
  rowCount,
  destinations = [],
  defaultFlowOpen = false,
}: WorkbookProps) {
  const { slug, name, prices } = data
  const { credits, spend: spendCredits, sync: syncCredits } = useCredits()
  const [rows, setRows] = useState<WRow[]>(() =>
    repeatRows(data.rows, rowCount)
  )
  const [enrich, setEnrich] = useState<EnrichCol[]>(() =>
    data.enrich.map((c) => toEnrichCol(c, prices))
  )
  const [extraInputs, setExtraInputs] = useState<InputCol[]>(() =>
    data.inputs.map((c) => ({
      key: c.key,
      label: c.label,
      icon: inputIcon(c.dataType),
      width: c.width,
    }))
  )
  const pricesOf = (key: string) =>
    prices.filter((p) => p.capability === capabilityOf[key])
  const priceOf = (key: string) => unitPrice(pricesOf(key))
  const [hidden, setHiddenState] = useState<string[]>(data.hidden)
  // Columns running now (or just finished), for the coverage row.
  const [colRuns, setColRuns] = useState<
    Record<string, { ids: string[]; finished: boolean }>
  >({})
  // Cells being saved now, or just saved: "row:column".
  const [saving, setSaving] = useState<Record<string, "saving" | "saved">>({})
  // Team and signals per row, fetched the first time the panel opens for the row.
  const [details, setDetails] = useState<Record<string, CompanyDetails>>({})
  const [view, setView] = useState<View>("standard")
  const [onlyEmail, setOnlyEmail] = useState(false)
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<"ingen" | "navn" | "omsetning" | "passer">(
    "ingen"
  )
  // Column filters and sort the agent (and the table's own chips) control.
  const [filters, setFilters] = useState<ColumnFilter[]>([])
  const [columnSort, setColumnSort] = useState<SortState>(null)
  const rowsRef = useRef(rows)
  const filtersRef = useRef(filters)
  const sortRef = useRef(columnSort)
  const queryRef = useRef(query)
  useEffect(() => {
    rowsRef.current = rows
    filtersRef.current = filters
    sortRef.current = columnSort
    queryRef.current = query
  })
  const [autoRun, setAutoRun] = useState(true)
  const [selection, setSelection] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>({ view: "list" })
  const [sources, setSources] = useState<Source[]>(initialSources)
  const [stopFirst, setStopFirst] = useState(true)
  // "Run on new rows" per column, from the columns' config.
  const [autoCfg, setAutoCfg] = useState<Record<string, AutoRun>>(data.autoRun)
  const router = useRouter()
  const [flowOpen, setFlowOpen] = useState(defaultFlowOpen)
  const [flowExpanded, setFlowExpanded] = useState(false)
  // The column order is owned here, so the flow can read it and move things in it.
  const [order, setOrder] = useState<string[]>(() => {
    const base = data.columnOrder.includes("kommune")
      ? [...data.columnOrder]
      : (() => {
          const at = data.columnOrder.indexOf("orgnr")
          if (at === -1) return ["kommune", ...data.columnOrder]
          return [
            ...data.columnOrder.slice(0, at + 1),
            "kommune",
            ...data.columnOrder.slice(at + 1),
          ]
        })()
    // City and revenue sit together so a filter-and-sort is visible at once.
    const revenueAt = base.indexOf("omsetning")
    const cityAt = base.indexOf("kommune")
    if (revenueAt !== -1 && cityAt !== -1 && revenueAt !== cityAt + 1) {
      base.splice(revenueAt, 1)
      base.splice(base.indexOf("kommune") + 1, 0, "omsetning")
    }
    return base
  })
  const [autoNew, setAutoNew] = useState(() => !!data.autoRun.epost)
  // "Only run if" per column, from the columns' config.
  const [runIf, setRunIfState] = useState<Record<string, RunIf>>(data.runIf)
  // The condition being edited: the column to run, and the column it looks at.
  const [editingIf, setEditingIf] = useState<{
    key: string
    column: string
    /** The column header the popover sits under. */
    anchor: HTMLElement | null
  } | null>(null)
  // Rows "Run on new rows" didn't get to (weekly cap or balance), per column.
  // Shown as "Waiting" and retried the next time the table opens.
  const [waiting, setWaiting] = useState<Record<string, string[]>>({})
  const [catQuery, setCatQuery] = useState("")
  const [savingWaterfall, setSavingWaterfall] = useState(false)
  const wfFormId = useId()
  const catSearch = useRef<HTMLInputElement>(null)
  const [addCount, setAddCount] = useState(10)
  const [sheetTab, setSheetTab] = useState("tabell")
  const [toast, setToast] = useState<string | null>(null)
  // Enrichments running: stop in the browser and end on the server.
  const active = useRef(new Set<ActiveRun>())
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ rows, sources, stopFirst, waiting })
  // "Only run if": the columns (set once they're built) and the conditions,
  // read by run() and the auto-run.
  const columnsRef = useRef<RecordColumn<WRow>[]>([])
  const runIfLatest = useRef(runIf)
  useEffect(() => {
    runIfLatest.current = runIf
  })
  /** Does the row meet the column's "Only run if"? No condition: yes. */
  const passesRef = useRef((key: string, r: WRow) => {
    const cond = runIfLatest.current[key]
    if (!cond) return true
    const col = columnsRef.current.find((x) => x.id === cond.column)
    if (!col) return true
    return matches(r, col, { id: "", columnId: cond.column, ...cond })
  })
  useEffect(() => {
    latest.current = { rows, sources, stopFirst, waiting }
  })

  useEffect(
    () => () => {
      for (const job of active.current) job.cancel()
      if (toastT.current) clearTimeout(toastT.current)
    },
    []
  )

  const showToast = (m: string) => {
    if (toastT.current) clearTimeout(toastT.current)
    setToast(m)
    toastT.current = setTimeout(() => setToast(null), 2400)
  }

  // Changes show right away and are saved in the background. If saving fails,
  // we say so; the next load shows what was actually saved.
  const persist = (p: Promise<{ ok: boolean; error?: string }>) =>
    p.then(
      (r) => {
        if (!r.ok) showToast(r.error ?? "Couldn't save the change")
        return r.ok
      },
      () => {
        showToast("Couldn't save the change. Check your connection.")
        return false
      }
    )

  /** Save a cell in the background and show dot → check in the cell. */
  const saveCell = (
    rowId: string,
    colId: string,
    p: Promise<{ ok: boolean; error?: string }>
  ) => {
    const k = `${rowId}:${colId}`
    setSaving((m) => ({ ...m, [k]: "saving" }))
    void persist(p).then((ok) => {
      if (!ok) {
        setSaving(({ [k]: _x, ...rest }) => rest)
        return
      }
      setSaving((m) => ({ ...m, [k]: "saved" }))
      setTimeout(() => {
        setSaving((m) => {
          if (m[k] !== "saved") return m
          const { [k]: _y, ...rest } = m
          return rest
        })
      }, 1200)
    })
  }

  const setHidden: Dispatch<SetStateAction<string[]>> = (action) => {
    const next = typeof action === "function" ? action(hidden) : action
    setHiddenState(next)
    void persist(saveColumnLayout(slug, { hidden: next }))
  }
  const saveOrder = (order: string[]) =>
    void persist(saveColumnLayout(slug, { order }))

  const loadDetails = (rowId: string) => {
    if (details[rowId] || rowId.includes("~")) return
    getCompanyDetails(slug, rowId).then(
      (d) => d && setDetails((m) => ({ ...m, [rowId]: d })),
      () => {
        // Show empty lists instead of "Loading…" forever.
        setDetails((m) => ({ ...m, [rowId]: { team: [], signals: [] } }))
        showToast("Couldn't load team and signals")
      }
    )
  }

  /* ── running ── */

  /*
   * Credits follow three steps on the server (lib/credits): reserve before
   * the run starts, charge per cell from the price list (only on a match for
   * lookups), and end so whatever wasn't used is freed again. If the balance or
   * "max credits" doesn't cover it, only the covered rows run.
   */
  const hasSources = data.sources.length > 0
  const labelOf = (key: string) =>
    enrich.find((c) => c.key === key)?.label ?? key

  /**
   * "Send to <CRM>": sends the rows with the same push as the action bar
   * (lib/integrations/push), not the credit engine. The cells show the stroke
   * while it runs, and the outcome per row when the push is over. "Only run if"
   * applies; copies from ?rows= are never sent.
   */
  const runCrm = (
    key: string,
    provider: CrmProvider,
    requested: string[],
    opts: { auto?: boolean }
  ) => {
    const dest = destinations.find((d) => d.provider === provider)
    if (!dest) {
      if (!opts.auto)
        showToast(
          `${labelOf(key)}: the CRM isn't connected. Connect it under Integrations.`
        )
      return
    }
    const rowById = new Map(latest.current.rows.map((r) => [r.id, r]))
    const ids = requested.filter((id) => {
      const r = rowById.get(id)
      return (
        r &&
        !id.includes("~") &&
        r.cells[key]?.s !== "run" &&
        passesRef.current(key, r)
      )
    })
    if (!ids.length) return
    const only = new Set(ids)
    const setCells = (cell: (id: string) => Cell) =>
      setRows((rs) =>
        rs.map((r) =>
          only.has(r.id)
            ? { ...r, cells: { ...r.cells, [key]: cell(r.id) } }
            : r
        )
      )
    setCells(() => ({ s: "run" }))
    void crm.send(dest, ids, (runId) => {
      if (!runId) return setCells(() => ({ s: "idle" }))
      getPushRowResults(runId).then(
        (results) => {
          const byRow = new Map(results.map((x) => [x.rowId, x.cell]))
          const at = Date.now()
          setCells((id) => {
            const c = byRow.get(id)
            if (!c) return { s: "idle" }
            if (c.state === "error") return { s: "err", v: c.message, at }
            return {
              s: "ok",
              v:
                c.state === "sent"
                  ? `Sent ${signalDato(c.at)}`
                  : c.state === "unchanged"
                    ? "Unchanged"
                    : `In ${dest.label}`,
              at,
            }
          })
        },
        () => setCells(() => ({ s: "idle" }))
      )
    })
  }

  const run = (
    key: string,
    requested: string[],
    opts: {
      maxCredits?: number
      /**
       * Must succeed before the run (e.g. saving a new column). The cells show
       * the stroke right away; if it fails, they go back to empty.
       */
      before?: () => Promise<boolean>
      /** Started by "Run on new rows": counts toward the weekly cap. */
      auto?: boolean
    } = {}
  ) => {
    // Action columns send to the CRM instead of fetching data.
    const crmTarget = crmProviderOf(key)
    if (crmTarget) return runCrm(key, crmTarget, requested, opts)
    // Cells already running are skipped, so nothing is charged twice.
    const busy = new Set(
      latest.current.rows
        .filter((r) => r.cells[key]?.s === "run")
        .map((r) => r.id)
    )
    // "Only run if": rows that don't meet the condition are skipped.
    const rowById = new Map(latest.current.rows.map((r) => [r.id, r]))
    const ids = requested.filter((id) => {
      const r = rowById.get(id)
      return !busy.has(id) && (!r || passesRef.current(key, r))
    })
    if (!ids.length) return
    const setStatus = (which: string[], cell: Cell) => {
      const set = new Set(which)
      setRows((rs) =>
        rs.map((r) =>
          set.has(r.id) ? { ...r, cells: { ...r.cells, [key]: cell } } : r
        )
      )
    }
    // The previous value, so a new, different value can be marked "changed".
    const prevVal = new Map<string, string>()
    for (const r of latest.current.rows) {
      const c = r.cells[key]
      if (c?.s === "ok" && c.v && ids.includes(r.id)) prevVal.set(r.id, c.v)
    }
    // Shown as "running" right away; the reservation takes a moment.
    setStatus(ids, { s: "run" })

    let stopped = false
    let stopEnrich = () => {}
    let endRun = (_status: "done" | "cancelled") => {}
    const job: ActiveRun = {
      cancel: () => {
        stopped = true
        stopEnrich()
        endRun("cancelled")
      },
    }
    active.current.add(job)

    void (async () => {
      if (opts.before && !(await opts.before())) {
        active.current.delete(job)
        setStatus(ids, { s: "idle" })
        return
      }
      const res = await startEnrichment({
        workbookSlug: slug,
        columnKey: key,
        rowCount: ids.length,
        maxCredits: opts.maxCredits,
        auto: opts.auto,
      }).catch(() => null)

      if (stopped) {
        if (res?.ok) void endEnrichment(res.runId, "cancelled")
        active.current.delete(job)
        return
      }
      if (!res || !res.ok) {
        active.current.delete(job)
        setStatus(ids, { s: "idle" })
        if (res && "credits" in res) syncCredits(res.credits)
        if (opts.auto) {
          // The rows wait and run the next time the table opens with room under the cap.
          setWaiting((w) => ({ ...w, [key]: [...(w[key] ?? []), ...ids] }))
          if (res && "reason" in res)
            showToast(
              res.reason === "week"
                ? `Run on new rows: the weekly cap for ${labelOf(key)} is reached. ${antallRader(ids.length)} waiting.`
                : `Run on new rows: not enough credits for ${labelOf(key)}. ${antallRader(ids.length)} waiting.`
            )
          return
        }
        showToast(
          !res
            ? "Couldn't reach the server. Try again."
            : "error" in res
              ? res.error
              : res.reason === "max"
                ? `Max credits is lower than one row (${res.unit} credits)`
                : `Not enough credits: one row costs ${res.unit}, you have ${nok.format(res.credits.available)} available`
        )
        return
      }

      const runIds = ids.slice(0, res.allowed)
      // The column's status in the coverage row: "12/30", then "Done".
      setColRuns((m) => {
        const cur = m[key]
        const all =
          cur && !cur.finished ? [...new Set([...cur.ids, ...runIds])] : runIds
        return { ...m, [key]: { ids: all, finished: false } }
      })
      if (res.allowed < ids.length) {
        setStatus(ids.slice(res.allowed), { s: "idle" })
        if (opts.auto) {
          const rest = ids.slice(res.allowed)
          setWaiting((w) => ({ ...w, [key]: [...(w[key] ?? []), ...rest] }))
        }
        showToast(
          opts.auto
            ? `Run on new rows: the cap covered ${res.allowed} of ${ids.length} new rows in ${labelOf(key)}. The rest are waiting.`
            : `Credits for ${res.allowed} of ${ids.length} rows. The rest are untouched.`
        )
      }

      // Charges are sent in order, so the server sees them as the cells finished.
      let chain: Promise<unknown> = Promise.resolve()
      let remaining = runIds.length
      let ended = false
      endRun = (status) => {
        if (ended) return
        ended = true
        active.current.delete(job)
        if (status === "done") {
          setColRuns((m) =>
            m[key] ? { ...m, [key]: { ...m[key], finished: true } } : m
          )
          // "Done" stays a moment, then the normal coverage comes back.
          setTimeout(() => {
            setColRuns((m) => {
              if (!m[key]?.finished) return m
              const { [key]: _done, ...rest } = m
              return rest
            })
          }, 1600)
        } else {
          setColRuns((m) => {
            const { [key]: _gone, ...rest } = m
            return rest
          })
        }
        chain = chain.then(() =>
          endEnrichment(res.runId, status).then(
            (r) => r.ok && syncCredits(r.credits),
            () => {}
          )
        )
      }

      const showNettside = (
        rowId: string,
        crawled: {
          cell: {
            status: "ok" | "none" | "err"
            value?: string | null
            pageUrl?: string | null
            ms?: number | null
            credits: number
            trace?:
              | {
                  source: string
                  result: "hit" | "miss" | "skipped"
                  ms: number
                  credits: number
                }[]
              | null
          }
          credits: Parameters<typeof syncCredits>[0]
        }
      ) => {
        const c = crawled.cell
        const prev = prevVal.get(rowId)
        const cell: Cell = {
          s: c.status === "ok" ? "ok" : c.status === "err" ? "err" : "none",
          ...(c.value ? { v: c.value } : {}),
          src: c.pageUrl ?? "Nettside",
          ...(c.ms != null ? { ms: c.ms } : {}),
          kr: c.credits,
          trace: (c.trace ?? []).map((t) => ({
            src: t.source,
            res:
              t.result === "hit"
                ? ("treff" as const)
                : t.result === "miss"
                  ? ("ingen treff" as const)
                  : ("ikke forsøkt" as const),
            ms: t.ms,
            kr: t.credits,
          })),
          at: Date.now(),
          ...(prev && prev !== c.value ? { prev } : {}),
        }
        setRows((rs) =>
          rs.map((x) =>
            x.id === rowId && x.cells[key]?.s === "run"
              ? { ...x, cells: { ...x.cells, [key]: cell } }
              : x
          )
        )
        if (c.credits) spendCredits(c.credits)
        syncCredits(crawled.credits, c.credits)
      }

      // Real fetching. The simulation below covers the other columns.
      // Showcase: Signalt crawls one row per run; here every selected row is
      // fetched, three at a time, so the column fills while you watch.
      if (key === "nettside") {
        const queue = [...runIds]
        const worker = async () => {
          for (let rowId = queue.shift(); rowId; rowId = queue.shift()) {
            const crawled = await crawlWebsiteRow(res.runId, rowId).catch(
              () => null
            )
            if (stopped) return
            if (crawled && crawled.ok && "cell" in crawled)
              showNettside(rowId, crawled)
            else
              setStatus([rowId], {
                s: "err",
                v:
                  crawled && !crawled.ok
                    ? crawled.error
                    : "Couldn't fetch the website",
              })
          }
        }
        await Promise.all([worker(), worker(), worker()])
        endRun(stopped ? "cancelled" : "done")
        return
      }

      if (isRegisterColumn(key)) {
        type Enriched = Extract<
          Awaited<ReturnType<typeof enrichRegisterRows>>,
          { ok: true }
        >
        const cells: Enriched["cells"] = []
        // Lands one batch: its cells get their values (and the landing motion) right away.
        const land = (batch: Enriched["cells"]) => {
        const at = Date.now()
        const byRow = new Map(batch.map((cell) => [cell.rowId, cell]))
        setRows((rs) =>
          rs.map((x) => {
            const c = byRow.get(x.id)
            if (!c || x.cells[key]?.s !== "run") return x
            const prev = prevVal.get(x.id)
            const cell: Cell = {
              s: c.status === "ok" ? "ok" : c.status === "err" ? "err" : "none",
              ...(c.value ? { v: c.value } : {}),
              ...(c.source ? { src: c.source } : {}),
              ...(c.ms != null ? { ms: c.ms } : {}),
              kr: c.credits,
              trace: (c.trace ?? []).map((t) => ({
                src: t.source,
                res:
                  t.result === "hit"
                    ? ("treff" as const)
                    : t.result === "miss"
                      ? ("ingen treff" as const)
                      : ("ikke forsøkt" as const),
                ms: t.ms,
                kr: t.credits,
              })),
              at,
              ...(prev && prev !== c.value ? { prev } : {}),
            }
            return { ...x, cells: { ...x.cells, [key]: cell } }
          })
        )
        }
        let creditsState: Enriched | null = null
        let failed: string | null = null
        // Showcase: batches of 5 (Signalt uses 20), so cells land in a steady stream.
        for (let i = 0; i < runIds.length; i += 5) {
          const enriched = await enrichRegisterRows(
            res.runId,
            runIds.slice(i, i + 5)
          ).catch(() => null)
          if (stopped) {
            endRun("cancelled")
            return
          }
          if (!enriched || !enriched.ok) {
            failed =
              enriched && !enriched.ok
                ? enriched.error
                : "Couldn't reach the server"
            break
          }
          cells.push(...enriched.cells)
          land(enriched.cells)
          creditsState = enriched
        }
        if (failed && !cells.length) {
          setStatus(runIds, { s: "err", v: failed })
          endRun("done")
          return
        }
        const kr = cells.reduce((sum, cell) => sum + cell.credits, 0)
        if (failed) {
          const done = new Set(cells.map((cell) => cell.rowId))
          setStatus(
            runIds.filter((id) => !done.has(id)),
            { s: "err", v: failed }
          )
        }
        if (kr) spendCredits(kr)
        if (creditsState && creditsState.ok)
          syncCredits(creditsState.credits, kr)
        endRun("done")
        return
      }

      // Each cell finishes when its source answers (simulated latency from resolve),
      // not by row number. Cells that finish in the same frame arrive together.
      const latency = (id: string) => {
        const r = latest.current.rows.find((x) => x.id === id)
        if (!r) return 0
        const c = resolve(
          r,
          key,
          latest.current.sources,
          latest.current.stopFirst
        )
        const waterfall = c.trace?.reduce((n, t) => n + t.ms, 0)
        return 200 + (waterfall || c.ms || 0)
      }
      stopEnrich = sync.enrich(
        runIds.map((id) => ({ id, ms: latency(id) })),
        (done) => {
          const at = Date.now()
          const doneSet = new Set(done)
          const results = new Map<string, Cell>()
          for (const r of latest.current.rows) {
            if (!doneSet.has(r.id) || r.cells[key]?.s !== "run") continue
            const c = resolve(
              r,
              key,
              latest.current.sources,
              latest.current.stopFirst
            )
            // The price from the price list, the same rule the server charges by.
            const list = pricesOf(key)
            results.set(r.id, {
              ...c,
              kr: costOf({ source: c.src, status: outcomeOf(c) }, list),
              trace: c.trace?.map((t) => ({
                ...t,
                kr:
                  t.res === "treff"
                    ? costOf({ source: t.src, status: "ok" }, list)
                    : 0,
              })),
              at,
              prev:
                prevVal.get(r.id) && prevVal.get(r.id) !== c.v
                  ? prevVal.get(r.id)
                  : undefined,
            })
          }
          remaining -= done.length
          if (results.size) {
            setRows((rs) =>
              rs.map((x) => {
                const cell = results.get(x.id)
                return cell && x.cells[key]?.s === "run"
                  ? { ...x, cells: { ...x.cells, [key]: cell } }
                  : x
              })
            )
            let kr = 0
            for (const c of results.values()) kr += c.kr ?? 0
            if (kr) spendCredits(kr)
            const outcomes = [...results].map(([rowId, c]) => ({
              rowId,
              source: c.src ?? null,
              status: outcomeOf(c),
              value: c.v ?? null,
              ms: c.ms ?? null,
              trace:
                c.trace?.map((t) => ({
                  source: t.src,
                  result: traceResult[t.res],
                  ms: t.ms,
                  credits: t.kr,
                })) ?? null,
            })) satisfies CellOutcome[]
            chain = chain.then(() =>
              chargeEnrichment(res.runId, outcomes).then(
                (r) =>
                  r.ok
                    ? syncCredits(r.credits, kr)
                    : getCredits().then((s) => syncCredits(s, kr)),
                () =>
                  getCredits().then(
                    (s) => syncCredits(s, kr),
                    () => {}
                  )
              )
            )
          }
          if (remaining <= 0) endRun("done")
        }
      )
    })()
  }

  const stopAll = () => {
    for (const job of active.current) job.cancel()
    active.current.clear()
    setRows((rs) =>
      rs.map((r) => ({
        ...r,
        cells: Object.fromEntries(
          Object.entries(r.cells).map(([k, c]) => [
            k,
            c.s === "run" ? { s: "idle" as const } : c,
          ])
        ),
      }))
    )
    showToast("Run stopped. Unused credits were released.")
  }

  /* ── selection ── */

  // Status per running column: done and matches among the rows in the run.
  const colStatus = useMemo(() => {
    const out: Record<string, ColumnRun> = {}
    for (const [k, r] of Object.entries(colRuns)) {
      const set = new Set(r.ids)
      let done = 0
      let hits = 0
      for (const row of rows) {
        if (!set.has(row.id)) continue
        const st = row.cells[k]?.s
        if (st === "ok" || st === "none" || st === "err") done++
        if (st === "ok") hits++
      }
      out[k] = {
        total: r.ids.length,
        done,
        hits,
        rows: rows.length,
        finished: r.finished,
      }
    }
    return out
  }, [colRuns, rows])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = rows.filter((r) => {
      const c = r.company
      if (q && !`${c.navn} ${c.domene} ${c.orgnr}`.toLowerCase().includes(q))
        return false
      if (onlyEmail && !filled(r.cells.epost)) return false
      if (view === "mangler" && filled(r.cells.epost)) return false
      if (view === "klar" && !(filled(r.cells.epost) && filled(r.cells.leder)))
        return false
      if (view === "signaler" && !r.signal) return false
      return true
    })
    // The agent's sort is applied by RecordTable. The toolbar sort is the other path.
    if (columnSort || sort === "ingen") return list
    return [...list].sort((a, b) => {
      if (sort === "navn")
        return a.company.navn.localeCompare(b.company.navn, "en")
      if (sort === "omsetning") return b.company.omsetning - a.company.omsetning
      return b.company.fit - a.company.fit
    })
  }, [rows, query, onlyEmail, view, sort, columnSort])

  const totalCols = 5 + extraInputs.length + enrich.length
  const doneCells = rows.reduce(
    (n, r) =>
      n +
      enrich.filter((c) =>
        ["ok", "none", "err"].includes(statusOf(r.cells[c.key]))
      ).length,
    0
  )
  const pct = Math.round(
    (doneCells / Math.max(1, rows.length * enrich.length)) * 100
  )
  const running = rows.some((r) =>
    Object.values(r.cells).some((c) => c.s === "run")
  )
  const runningCols = enrich
    .filter((c) => rows.some((r) => r.cells[c.key]?.s === "run"))
    .map((c) => c.key)
  const runningKey = runningCols.join(",")
  const epostRunning = runningCols.includes("epost")

  /* ── sheet ── */

  const panelRow =
    panel.view === "record" || panel.view === "cell"
      ? rows.find((r) => r.id === panel.rowId)
      : undefined
  const panelCol =
    panel.view === "cell" ? enrich.find((c) => c.key === panel.key) : undefined
  const panelCell =
    panelRow && panelCol ? panelRow.cells[panelCol.key] : undefined

  useBreadcrumbTail(
    open && panel.view === "record" && panelRow
      ? panelRow.company.navn || "Untitled"
      : null
  )

  const show = (p: Panel) => {
    setPanel(p)
    setOpen(true)
  }

  // The tab in the company panel. Controlled from here, so j/k to the next row
  // stays on the same tab.
  const [recordTab, setRecordTab] = useState("oversikt")
  // Clicking the radar badge opens the panel on Signals. The badge sits inside
  // the name button, which opens the row; a button inside a button doesn't work,
  // so the click is caught before it gets there and says which tab to open.
  const openTab = useRef<string | null>(null)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest(".wbk-signal")) openTab.current = "signaler"
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])
  const openRow = (id: string) => {
    setRecordTab(openTab.current ?? "oversikt")
    openTab.current = null
    show({ view: "record", rowId: id })
  }

  // Load team and signals for the row the panel shows, also when j/k switches rows.
  const detailRowId = open && panel.view === "record" ? panel.rowId : null
  const loadDetailsRef = useRef(loadDetails)
  useEffect(() => {
    loadDetailsRef.current = loadDetails
  })
  useEffect(() => {
    if (detailRowId) loadDetailsRef.current(detailRowId)
  }, [detailRowId])

  // j/k (and ↑/↓ in the sheet) switch rows without animation while the record or cell is open.
  const stepRef = useRef<(dir: 1 | -1) => void>(() => {})
  useEffect(() => {
    stepRef.current = (dir) => {
      if (panel.view !== "record" && panel.view !== "cell") return
      const i = visible.findIndex((r) => r.id === panel.rowId)
      const next = visible[i + dir]
      if (!next) return
      setPanel(
        panel.view === "record"
          ? { view: "record", rowId: next.id }
          : { view: "cell", rowId: next.id, key: panel.key }
      )
    }
  })
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target instanceof HTMLElement ? e.target : null
      if (
        t?.closest(
          'input, textarea, [contenteditable="true"], [data-slot$="-content"], [role="grid"]'
        )
      )
        return
      const inSheet = !!t?.closest(".sheet")
      const dir =
        e.key === "j" || (inSheet && e.key === "ArrowDown")
          ? 1
          : e.key === "k" || (inSheet && e.key === "ArrowUp")
            ? -1
            : 0
      if (!dir) return
      e.preventDefault()
      stepRef.current(dir)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  // ⌘↵ / Ctrl+↵ saves and runs from anywhere in the waterfall setup.
  useEffect(() => {
    if (!open || panel.view !== "config") return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== "Enter") return
      const form = document.getElementById(wfFormId)
      if (!(form instanceof HTMLFormElement)) return
      e.preventDefault()
      form.requestSubmit()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, panel.view, wfFormId])

  // The Enrichments search gets focus when the list opens (not on touch).
  useEffect(() => {
    if (open && panel.view === "list" && !prefersTouch())
      requestAnimationFrame(() =>
        catSearch.current?.focus({ preventScroll: true })
      )
  }, [open, panel.view])

  /* ── edits ── */

  const commitCompany = (
    rowId: string,
    field: CompanyField | "navn",
    value: string | boolean
  ) => {
    setRows((rs) =>
      rs.map((r) => {
        if (r.id !== rowId) return r
        const c = r.company
        let next: Company
        if (field === "ansatte" || field === "omsetning") {
          const n = Number(String(value).replace(/\s/g, "").replace(",", "."))
          next = { ...c, [field]: Number.isFinite(n) ? n : 0 }
        } else if (field === "icp") {
          const on = value === true || value === "true"
          next = {
            ...c,
            icp: on,
            fit: on ? Math.max(65, c.fit) : Math.min(40, c.fit),
          }
        } else next = { ...c, [field]: String(value).trim() }
        return { ...r, company: next }
      })
    )
    saveCell(
      rowId,
      field,
      updateRowField(slug, rowId, field as RowField, value)
    )
    if (autoRun && field === "domene" && value)
      for (const e of enrich) {
        if (e.key === "nettside") continue
        const row = rows.find((r) => r.id === rowId)
        if (row && statusOf(row.cells[e.key]) === "idle") run(e.key, [rowId])
      }
  }

  /**
   * "Send to <CRM>" as a column. Doesn't run by itself: rows only leave
   * Signalt when you run the column, or with "Run on new rows".
   */
  const addCrmColumn = (key: string) => {
    const dest = destinations.find((d) => crmKey(d.provider) === key)
    if (!dest) return
    if (enrich.some((c) => c.key === key)) {
      showToast(`"Send to ${dest.label}" already exists`)
      return
    }
    const label = `Send to ${dest.label}`
    setEnrich((cs) => [
      ...cs,
      { key, label, icon: iconFor(key), src: "Handling", kr: 0, width: 170 },
    ])
    setOpen(false)
    showToast(`Added "${label}". Run the column to send the rows.`)
    void persist(addColumnAction(slug, { key, label, kind: "enrichment" }))
  }

  /** Adds the column and runs `only` (default: every row). */
  const addEnrichment = (key: string, only?: string[]) => {
    const item = catalog.flatMap((g) => g.items).find((i) => i.key === key)
    if (!item) return
    if (key === "nettside") {
      if (enrich.some((c) => c.key === key)) {
        showToast(
          "\"Website contact\" already exists. Run one row from the cell."
        )
        return
      }
      setEnrich((cs) => [
        ...cs,
        {
          key,
          label: item.label,
          icon: item.icon,
          src: item.src,
          kr: priceOf(key),
          width: 220,
        },
      ])
      showToast("Added \"Website contact\". Open a row and run the cell.")
      void persist(
        addColumnAction(slug, {
          key,
          label: item.label,
          kind: "enrichment",
          provider: item.src,
        })
      )
      return
    }
    const ids = only ?? rows.map((r) => r.id)
    if (enrich.some((c) => c.key === key)) {
      const empty = new Set(
        rows.filter((r) => statusOf(r.cells[key]) !== "ok").map((r) => r.id)
      )
      run(
        key,
        ids.filter((id) => empty.has(id))
      )
      showToast(`"${item.label}" already exists – running empty cells`)
      return
    }
    setEnrich((cs) => [
      ...cs,
      {
        key,
        label: item.label,
        icon: item.icon,
        src: item.src,
        kr: priceOf(key),
        width: 160,
      },
    ])
    showToast(`Added "${item.label}", running ${antallRader(ids.length)}`)
    // The column must exist in the database before the run, so the cells can be saved.
    // The stroke shows right away; the save happens first thing in the run.
    run(key, ids, {
      before: () =>
        persist(
          addColumnAction(slug, {
            key,
            label: item.label,
            kind: item.src === "Prompt" ? "prompt" : "enrichment",
            provider: item.src,
          })
        ),
    })
  }

  const addRows = () => {
    const n = Math.max(1, Math.min(100, addCount))
    const fresh: WRow[] = Array.from({ length: n }, () => {
      const id = crypto.randomUUID()
      return {
        id,
        company: emptyCompany(id),
        extra: {},
        cells: Object.fromEntries(
          enrich.map((c) => [c.key, { s: "idle" as const }])
        ),
      }
    })
    setRows((rs) => [...rs, ...fresh])
    showToast(`Added ${n === 1 ? "one empty row" : `${n} empty rows`}`)
    void persist(
      addRowsAction(
        slug,
        fresh.map((r) => r.id)
      )
    )
  }

  const saveWaterfall = (maxCredits: number) => {
    if (savingWaterfall || epostRunning) return
    setSavingWaterfall(true)
    const ids = rows.map((r) => r.id)
    setOpen(false)
    // "Run on new rows" is the same setting as in the column menu.
    const want = autoNew ? (autoCfg.epost?.weekly ?? AUTO_RUN_WEEKLY[1]) : null
    const changed = want !== (autoCfg.epost?.weekly ?? null)
    if (enrich.some((c) => c.key === "epost")) {
      if (changed) setAuto("epost", want)
      run("epost", ids, { maxCredits })
    } else {
      setEnrich((cs) => [
        ...cs,
        { ...(baseEnrich[1] as EnrichCol), kr: priceOf("epost") },
      ])
      run("epost", ids, {
        maxCredits,
        before: () =>
          persist(
            addColumnAction(slug, {
              key: "epost",
              label: "Email",
              kind: "enrichment",
              provider: "waterfall",
            })
          ).then((ok) => {
            if (ok && want !== null) setAuto("epost", want)
            return ok
          }),
      })
    }
    showToast("Waterfall saved – running Email for all rows")
    setSavingWaterfall(false)
  }

  /* ── columns ── */

  const deleteRow = (id: string) => deleteRowsNow([id])

  const deleteRowsNow = (ids: string[]) => {
    const gone = new Set(ids)
    const name =
      ids.length === 1
        ? rows.find((r) => r.id === ids[0])?.company.navn || "The record"
        : `${ids.length} rows`
    if (
      panel.view !== "list" &&
      panel.view !== "config" &&
      gone.has(panel.rowId)
    )
      setOpen(false)
    setRows((rs) => rs.filter((r) => !gone.has(r.id)))
    setSelection((sel) => sel.filter((x) => !gone.has(x)))
    showToast(`${name} deleted`)
    void persist(
      deleteRowsAction(
        slug,
        ids.filter((id) => !id.includes("~"))
      )
    )
  }

  // Rows waiting for the "Delete?" confirmation.
  const [confirmRows, setConfirmRows] = useState<string[] | null>(null)
  // A plan that sends rows to a CRM waits here until the user has answered.
  const [confirmSend, setConfirmSend] = useState<{
    plan: FlowPlan
    resolve: (go: boolean) => void
  } | null>(null)

  const crm = useCrmPush(slug, showToast)

  /** CSV with the visible columns, in display order. */
  const exportCsv = (ids: string[]) => {
    const set = new Set(ids)
    const list = visible.filter((r) => set.has(r.id))
    const cols = columns.filter((c) => !hidden.includes(c.id))
    const esc = (v: unknown) => {
      let t = v === null || v === undefined ? "" : String(v)
      // Values from websites can start with =, +, - or @ and become a
      // formula in Excel. A leading apostrophe turns them into text.
      if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`
      return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
    }
    // Semicolons and BOM: opens correctly in Norwegian Excel.
    const csv =
      "\uFEFF" +
      [cols.map((c) => esc(c.header)).join(";")]
        .concat(list.map((r) => cols.map((c) => esc(c.accessor(r))).join(";")))
        .join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${slug}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${antallRader(list.length)} as CSV`)
  }

  const copyValue = (rowId: string, columnId: string) => {
    const row = rows.find((r) => r.id === rowId)
    const col = columns.find((c) => c.id === columnId)
    if (!row || !col) return
    const v = col.accessor(row)
    void navigator.clipboard.writeText(v == null ? "" : String(v)).then(
      () => showToast("Copied"),
      () => showToast("Couldn't copy")
    )
  }

  const rowMenu = ({ rowId, rowIds, columnId }: RowMenuTarget) => {
    const n = rowIds.length
    const rader = n === 1 ? "this row" : `${n} rows`
    const col = enrich.find((c) => c.key === columnId)
    return (
      <>
        <MenuGroup>
          {n === 1 && (
            <MenuItem
              className="rec-item"
              onSelect={() => show({ view: "record", rowId })}
            >
              <Icon icon={ArrowRight01Icon} className="rec-item-icon" />
              Open record
            </MenuItem>
          )}
          {n === 1 && col && (
            <MenuItem
              className="rec-item"
              onSelect={() => show({ view: "cell", rowId, key: col.key })}
            >
              <Icon icon={Layers01Icon} className="rec-item-icon" />
              Show cell details
            </MenuItem>
          )}
          {columnId && (
            <MenuItem
              className="rec-item"
              onSelect={() => copyValue(rowId, columnId)}
            >
              <Icon icon={Copy01Icon} className="rec-item-icon" />
              Copy value
            </MenuItem>
          )}
        </MenuGroup>
        <MenuSeparator className="rec-sep" />
        <MenuGroup>
          {col && (
            <MenuItem
              className="rec-item"
              onSelect={() => run(col.key, rowIds)}
            >
              <Icon icon={PlayIcon} className="rec-item-icon" />
              Run {col.label} for {rader}
            </MenuItem>
          )}
          <MenuItem
            className="rec-item"
            onSelect={() => {
              for (const c of enrich) run(c.key, rowIds)
              showToast(`Running ${rader} in ${enrich.length} columns`)
            }}
          >
            <Icon icon={DatabaseSync01Icon} className="rec-item-icon" />
            Run all enrichments for {rader}
          </MenuItem>
        </MenuGroup>
        <MenuSeparator className="rec-sep" />
        <MenuGroup>
          {!selection.includes(rowId) && (
            <MenuItem
              className="rec-item"
              onSelect={() => setSelection((s) => [...s, rowId])}
            >
              <Icon icon={CheckmarkSquare02Icon} className="rec-item-icon" />
              Select row
            </MenuItem>
          )}
          <MenuItem
            className="rec-item"
            onSelect={() => {
              // To company search with companies like these rows.
              const picked = rows.filter((r) => rowIds.includes(r.id))
              const search = lookalikeSearch(
                picked.map((r) => ({
                  nace: r.company.nace || null,
                  fylke: r.company.fylke || null,
                  // 0 means we don't know, not that they have no employees.
                  ansatte: r.company.ansatte || null,
                }))
              )
              if (!search) {
                showToast("The rows are missing both industry and employee count")
                return
              }
              router.push(`${BASE}/selskaper?${search}`)
            }}
          >
            <Icon icon={SearchList01Icon} className="rec-item-icon" />
            Find similar
          </MenuItem>
          <MenuItem className="rec-item" onSelect={() => exportCsv(rowIds)}>
            <Icon icon={Download04Icon} className="rec-item-icon" />
            Export {rader} as CSV
          </MenuItem>
          {destinations.map((d) => (
            <MenuItem
              key={d.provider}
              className="rec-item"
              disabled={crm.progress !== null}
              onSelect={() => void crm.send(d, rowIds)}
            >
              <Icon icon={CloudUploadIcon} className="rec-item-icon" />
              Send {rader} to {d.label}
            </MenuItem>
          ))}
        </MenuGroup>
        <MenuSeparator className="rec-sep" />
        <MenuItem
          className="rec-item"
          data-variant="danger"
          onSelect={() => setConfirmRows(rowIds)}
        >
          <Icon icon={Delete02Icon} className="rec-item-icon" />
          Delete {rader}…
        </MenuItem>
      </>
    )
  }

  const runColumn = (c: EnrichCol, which: "tomme" | "alle") => {
    if (latest.current.rows.some((r) => r.cells[c.key]?.s === "run")) return
    const ids = latest.current.rows
      .filter(
        (r) =>
          which === "alle" || ["idle", "err"].includes(statusOf(r.cells[c.key]))
      )
      .map((r) => r.id)
    if (!ids.length) {
      showToast(`All cells in ${c.label} have run`)
      return
    }
    const rowById = new Map(latest.current.rows.map((r) => [r.id, r]))
    const ok = ids.filter((id) => passesRef.current(c.key, rowById.get(id)!))
    const cond = runIf[c.key]
    const headers = new Map(columnsRef.current.map((x) => [x.id, x.header]))
    if (!ok.length) {
      showToast(
        `No rows meet the condition: ${cond ? runIfText(cond, headers) : ""}`
      )
      return
    }
    run(c.key, ok)
    showToast(
      ok.length < ids.length && cond
        ? `Running ${c.label} for ${ok.length} of ${antallRader(ids.length)}. The rest don't meet "${runIfText(cond, headers)}".`
        : `Running ${c.label} for ${antallRader(ok.length)}`
    )
  }
  const runColumnRef = useRef(runColumn)
  useEffect(() => {
    runColumnRef.current = runColumn
  })

  /** "Run on new rows": the weekly cap, or null for off. */
  const setAuto = (key: string, weekly: number | null) => {
    const before = autoCfg
    setAutoCfg((m) => {
      const { [key]: _old, ...rest } = m
      return weekly === null
        ? rest
        : {
            ...rest,
            [key]: { weekly, since: m[key]?.since ?? new Date().toISOString() },
          }
    })
    void persist(setColumnAutoRun(slug, key, weekly)).then((ok) => {
      if (!ok) setAutoCfg(before)
    })
  }
  /** "Only run if": the condition, or null to remove it. */
  const setRunIf = (key: string, cond: RunIf | null) => {
    const before = runIf
    setRunIfState((m) => {
      const { [key]: _old, ...rest } = m
      return cond ? { ...rest, [key]: cond } : rest
    })
    void persist(setColumnRunIf(slug, key, cond)).then((ok) => {
      if (!ok) setRunIfState(before)
    })
  }
  /** Removes "Only run if" on several columns in one update. */
  const clearRunIf = (keys: string[]) => {
    if (!keys.length) return
    const before = runIf
    setRunIfState((m) =>
      Object.fromEntries(Object.entries(m).filter(([k]) => !keys.includes(k)))
    )
    void Promise.all(
      keys.map((key) => persist(setColumnRunIf(slug, key, null)))
    ).then((oks) => {
      // If one fails, only the failed ones are reverted.
      const failed = keys.filter((_, i) => !oks[i])
      if (failed.length)
        setRunIfState((m) => ({
          ...m,
          ...Object.fromEntries(
            failed.flatMap((k) => (before[k] ? [[k, before[k]]] : []))
          ),
        }))
    })
  }
  const setRunIfRef = useRef(setRunIf)
  useEffect(() => {
    setRunIfRef.current = setRunIf
  })

  const setAutoRef = useRef(setAuto)
  useEffect(() => {
    setAutoRef.current = setAuto
  })

  const runRef = useRef(run)
  const showToastRef = useRef(showToast)
  useEffect(() => {
    runRef.current = run
    showToastRef.current = showToast
  })

  // Rows a signal added since last time: run while the table is open.
  // The server enforces the weekly cap. Each row is tried once per open (the
  // guard is cleared when the table closes, also StrictMode in dev, so they're retried).
  //
  // Chaining: if Email has "Only run if Good fit? is Yes", it waits until
  // Good fit? is done on the new rows, then runs the ones that fit, together.
  // Rows that don't fit stay untouched.
  const pendingKey = JSON.stringify(data.autoPending)
  const autoTried = useRef(new Set<string>())
  useEffect(() => () => autoTried.current.clear(), [])
  useEffect(() => {
    const pendingAll = JSON.parse(pendingKey) as Record<string, string[]>
    const rowOf = new Map(rows.map((r) => [r.id, r]))
    const batches: [string, string[]][] = []
    for (const [key, ids] of Object.entries(pendingAll)) {
      if (!autoCfg[key]) continue
      const cond = runIf[key]
      const open = ids.filter((id) => {
        const r = rowOf.get(id)
        return (
          r &&
          !autoTried.current.has(`${key}:${id}`) &&
          !(waiting[key] ?? []).includes(id) &&
          statusOf(r.cells[key]) === "idle"
        )
      })
      // Waits for the column the condition looks at, until it's done on the rows.
      if (
        cond &&
        open.some((id) => {
          const s = statusOf(rowOf.get(id)?.cells[cond.column])
          return (
            s === "run" ||
            (s === "idle" && (pendingAll[cond.column] ?? []).includes(id))
          )
        })
      )
        continue
      const ready = open.filter((id) => passesRef.current(key, rowOf.get(id)!))
      for (const id of open) autoTried.current.add(`${key}:${id}`)
      if (ready.length) batches.push([key, ready])
    }
    if (!batches.length) return
    for (const [key, ids] of batches) runRef.current(key, ids, { auto: true })
    showToastRef.current(
      `Run on new rows: ${batches
        .map(([key, ids]) => `${labelOf(key)} for ${antallRader(ids.length)}`)
        .join(", ")}`
    )
    // labelOf is stable enough; rows is tracked for the chaining.
  }, [pendingKey, rows, autoCfg, runIf, waiting])

  // New rows from a signal count as seen when the table is open: the bell
  // notification goes away. "New" stays until next time.
  const hasFresh = rows.some((r) => r.fresh)
  useEffect(() => {
    if (hasFresh) void markSignalNotificationsRead(slug)
  }, [hasFresh, slug])

  const columns = useMemo<RecordColumn<WRow>[]>(() => {
    const input: RecordColumn<WRow>[] = [
      {
        id: "navn",
        header: "Company",
        icon: Building03Icon,
        type: "text",
        width: 210,
        editable: true,
        accessor: (r) => r.company.navn,
        cell: (r) => (
          <>
            <CompanyLogo
              domain={r.company.domene}
              name={r.company.navn || "?"}
            />
            <span className="rec-trunc">
              {r.company.navn || <span className="enrich-muted">Company</span>}
            </span>
            {/* The bell's dot: added by the signal since last time. Not
                the word "New", which is a stage in the column next to it. */}
            {r.signal && (
              // The cell is itself a button, so the event goes in the title.
              <span
                className="wbk-signal"
                title={`${r.signal.text} · ${signalDato(r.signal.at)} · Click to see the signals`}
              >
                <Icon icon={Radar01Icon} size={12} />
                <span className="wbk-sr">
                  {r.signal.text}, {signalDato(r.signal.at)}
                </span>
              </span>
            )}
            {r.fresh && (
              <span className="wbk-new" title="New from the signal since last time">
                <span className="wbk-sr">New from the signal</span>
              </span>
            )}
          </>
        ),
      },
      {
        id: "domene",
        header: "Domain",
        icon: Link01Icon,
        type: "domain",
        width: 150,
        editable: true,
        accessor: (r) => r.company.domene,
      },
      {
        id: "orgnr",
        header: "Org no.",
        icon: HashtagIcon,
        type: "text",
        width: 118,
        editable: true,
        inputType: "numeric",
        accessor: (r) => r.company.orgnr,
        cell: (r) => <span className="wbk-mono">{r.company.orgnr}</span>,
      },
      {
        id: "kommune",
        header: "City",
        icon: Location01Icon,
        type: "text",
        width: 130,
        editable: true,
        accessor: (r) => r.company.kommune,
      },
      {
        id: "fase",
        header: "Stage",
        icon: Tag01Icon,
        type: "tag",
        width: 130,
        editable: true,
        options: faser.map((f) => ({ value: f, tone: faseTone[f] })),
        accessor: (r) => r.company.fase,
      },
      ...extraInputs.map<RecordColumn<WRow>>((c) => ({
        id: c.key,
        header: c.label,
        icon: c.icon,
        type: "text",
        width: c.width ?? 140,
        editable: true,
        accessor: (r) => r.extra[c.key] ?? "",
      })),
    ]
    const headers = new Map([
      ...input.map((x) => [x.id, x.header] as const),
      ...enrich.map((x) => [x.key, x.label] as const),
    ])
    const enr = enrich.map<RecordColumn<WRow>>((c) => ({
      id: c.key,
      header: c.label,
      icon: c.icon,
      // Revenue is a number (filters and sums work in NOK millions); the rest is text.
      type:
        c.key === "omsetning" || c.key === "resultat"
          ? "currency"
          : "enrichment",
      format: (n: number) => `NOK ${nok.format(n)}M`,
      width: c.width,
      accessor: (r) => {
        // Revenue is already on the company, so filters and sort work before the column is run.
        if (c.key === "omsetning") return r.company.omsetning
        const cell = r.cells[c.key]
        if (!filled(cell)) return null
        return cell?.v ?? ""
      },
      cell: (r) => {
        const cell = r.cells[c.key]
        if (statusOf(cell) === "idle" && waiting[c.key]?.includes(r.id))
          return (
            // The cell is itself a button, so the explanation goes in the title.
            <span
              className="enrich-muted wbk-waiting"
              title="The weekly cap for Run on new rows is reached. Runs by itself when there's room again."
            >
              Waiting
            </span>
          )
        const knownRevenue =
          c.key === "omsetning" && !filled(cell) && statusOf(cell) !== "run"
        return (
          <>
            <FreshTint key={cell?.at} at={cell?.at} />
            <EnrichmentValue
              // A key separate from FreshTint next to it (same timestamp).
              key={`verdi-${cell?.at ?? "ingen"}`}
              state={knownRevenue ? "value" : stateOf[statusOf(cell)]}
              value={
                knownRevenue
                  ? `NOK ${nok.format(r.company.omsetning)}M`
                  : cell?.v
              }
              source={cell?.src && sourceLabel(cell.src)}
              at={cell?.at}
              previous={cell?.prev}
            />
          </>
        )
      },
      headerAddon: (
        <Tip label={`Run ${c.label} for empty cells`}>
          <button
            type="button"
            className="wbk-run"
            aria-label={
              runningCols.includes(c.key)
                ? `Running ${c.label}`
                : `Run ${c.label} for empty cells`
            }
            aria-busy={runningCols.includes(c.key)}
            data-busy={runningCols.includes(c.key) ? "" : undefined}
            onClick={() => runColumnRef.current(c, "tomme")}
          >
            {runningCols.includes(c.key) ? (
              <Spinner size={12} />
            ) : (
              <Icon icon={PlayIcon} size={11} />
            )}
          </button>
        </Tip>
      ),
      menuItems: (
        <>
          <MenuSub>
            <MenuSubTrigger className="rec-item">
              <Icon icon={PlayIcon} size={12} className="rec-item-icon" />
              Run column
              <Icon
                icon={ArrowRight01Icon}
                size={12}
                className="rec-item-ind"
              />
            </MenuSubTrigger>
            <MenuSubContent className="rec-pop" sideOffset={4}>
              <MenuItem
                className="rec-item"
                onSelect={() => runColumnRef.current(c, "tomme")}
              >
                Empty cells
              </MenuItem>
              <MenuItem
                className="rec-item"
                onSelect={() => runColumnRef.current(c, "alle")}
              >
                All rows
              </MenuItem>
            </MenuSubContent>
          </MenuSub>
          <RunIfMenu
            label={c.label}
            value={runIf[c.key] ?? null}
            text={runIf[c.key] ? runIfText(runIf[c.key]!, headers) : null}
            columns={[
              ...input.map((x) => ({ id: x.id, header: x.header })),
              ...enrich
                .filter((x) => x.key !== c.key)
                .map((x) => ({ id: x.key, header: x.label })),
            ]}
            onPick={(column) =>
              // After the menu has closed, so focus goes to the form.
              requestAnimationFrame(() =>
                setEditingIf({
                  key: c.key,
                  column,
                  anchor: document.querySelector<HTMLElement>(
                    `[data-th="${c.key}"]`
                  ),
                })
              )
            }
            onClear={() => setRunIfRef.current(c.key, null)}
          />
          {/* Only when a signal fills the table: those are the rows it applies to. */}
          {hasSources && (
            <AutoRunMenu
              label={c.label}
              unit={c.kr}
              value={autoCfg[c.key]?.weekly ?? null}
              onChange={(w) => setAutoRef.current(c.key, w)}
            />
          )}
        </>
      ),
    }))
    return [...input, ...enr]
    // run/showToast are stable enough for the demo; the columns rebuild when data changes.
    // runningKey: the ▶ buttons show a busy state while the column runs.
  }, [enrich, extraInputs, runningKey, autoCfg, hasSources, waiting, runIf])

  // The conditions are read by run() and the auto-run, which outlive the render.
  useEffect(() => {
    columnsRef.current = columns
  })
  const ifColumn = editingIf
    ? columns.find((x) => x.id === editingIf.column)
    : undefined

  const coverage = (id: string) => {
    const e = enrich.find((c) => c.key === id)
    const n = e
      ? rows.filter((r) => filled(r.cells[id])).length
      : rows.filter((r) => {
          if (id === "navn") return !!r.company.navn
          if (id === "domene") return !!r.company.domene
          if (id === "orgnr") return !!r.company.orgnr
          if (id === "fase") return !!r.company.fase
          return !!r.extra[id]
        }).length
    return (
      <Coverage
        p={Math.round((n / Math.max(1, rows.length)) * 100)}
        run={colStatus[id]}
      />
    )
  }

  const addColumnMenu = (
    <Menu
      onAction={(v) => {
        if (v === "berikelse") show({ view: "list" })
        else if (v === "waterfall") show({ view: "config" })
        else if (v === "prompt") addEnrichment("prompt")
        else if (v === "formel") showToast("Formula column: coming soon")
        else if (v === "merge") showToast("Merge columns: coming soon")
      }}
    >
      <MenuTrigger className="rec-th-btn">
        <Icon icon={Add01Icon} />
        Add column
        <Icon icon={ArrowDown01Icon} size={12} />
      </MenuTrigger>
      <MenuContent className="rec-pop" align="end" sideOffset={2}>
        <MenuGroup>
          <MenuGroupLabel className="rec-label">Enrich</MenuGroupLabel>
          <MenuItem value="berikelse" className="rec-item">
            <Icon icon={DatabaseSync01Icon} className="rec-item-icon" />
            Add enrichment
          </MenuItem>
          <MenuItem value="waterfall" className="rec-item">
            <Icon icon={Layers01Icon} className="rec-item-icon" />
            Waterfall
          </MenuItem>
          <MenuItem value="prompt" className="rec-item">
            <Icon icon={BubbleChatIcon} className="rec-item-icon" />
            Prompt column
          </MenuItem>
          <MenuItem value="formel" className="rec-item">
            <Icon icon={FunctionIcon} className="rec-item-icon" />
            Formula
          </MenuItem>
          <MenuItem value="merge" className="rec-item">
            <Icon icon={GitMergeIcon} className="rec-item-icon" />
            Merge columns
          </MenuItem>
        </MenuGroup>
        <MenuSeparator className="rec-sep" />
        <MenuGroup>
          <MenuGroupLabel className="rec-label">Field</MenuGroupLabel>
          {INPUT_TYPES.map(([l, icon]) => (
            <MenuItem
              key={l}
              className="rec-item"
              onSelect={() => {
                const col = {
                  key: `felt-${Date.now()}`,
                  label: `${inputTypeLabel[l]} ${extraInputs.length + 1}`,
                }
                setExtraInputs((cs) => [...cs, { ...col, icon }])
                void persist(
                  addColumnAction(slug, { ...col, kind: "input", dataType: l })
                )
              }}
            >
              <Icon icon={icon} className="rec-item-icon" />
              {inputTypeLabel[l]}
            </MenuItem>
          ))}
        </MenuGroup>
      </MenuContent>
    </Menu>
  )

  /* ── sheet content ── */

  const berikelseTab = panelRow ? (
    <ul className="wbk-list">
      {enrich.map((c) => {
        const cell = panelRow.cells[c.key]
        return (
          <li key={c.key} className="wbk-list-row">
            <Icon icon={c.icon} className="wbk-muted" />
            <span className="wbk-list-main">
              <span className="wbk-list-title">
                <span className="rec-trunc">{c.label}</span>
                <span className="company-src">
                  {sourceLabel(cell?.src ?? c.src)}
                </span>
              </span>
              <span className="wbk-list-value">
                <EnrichmentValue
                  state={stateOf[statusOf(cell)]}
                  value={cell?.v}
                />
                {statusOf(cell) === "idle" && (
                  <span className="enrich-muted">Not run</span>
                )}
              </span>
            </span>
            <span className="wbk-num wbk-muted">
              {cell?.kr ? `${cell.kr} cr` : "0 cr"}
            </span>
            <Tip label={`Run ${c.label} again`}>
              <button
                type="button"
                className="sheet-ibtn"
                aria-label={`Run ${c.label} again`}
                onClick={() => run(c.key, [panelRow.id])}
              >
                <Icon icon={RefreshIcon} size={12} />
              </button>
            </Tip>
          </li>
        )
      })}
    </ul>
  ) : null

  let sheetContent: ReactNode = null
  if (panel.view === "record" && panelRow) {
    sheetContent = (
      <CompanySheetContent
        key="record"
        company={panelRow.company}
        team={
          details[panelRow.id]?.team ??
          (panelRow.id.includes("~") ? [] : undefined)
        }
        signals={
          details[panelRow.id]?.signals ??
          (panelRow.id.includes("~") ? [] : undefined)
        }
        owners={data.members}
        tab={recordTab}
        onTabChange={setRecordTab}
        onCommit={(f, v) => commitCompany(panelRow.id, f, v)}
        onAction={(a) =>
          a === "delete"
            ? deleteRow(panelRow.id)
            : showToast(
                a === "email"
                  ? `New email to ${panelRow.company.epost ?? panelRow.company.navn}`
                  : "Coming soon"
              )
        }
      >
        <SheetTab value="berikelse" icon={DatabaseSync01Icon}>
          Enrichment
        </SheetTab>
        <SheetTabPanel value="berikelse">{berikelseTab}</SheetTabPanel>
      </CompanySheetContent>
    )
  } else if (panel.view === "cell" && panelRow && panelCol) {
    sheetContent = (
      <CellDetails
        row={panelRow}
        col={panelCol}
        cell={panelCell}
        sources={sources}
        onRerun={() => run(panelCol.key, [panelRow.id])}
      />
    )
  } else if (panel.view === "config") {
    sheetContent = (
      <WaterfallConfig
        formId={wfFormId}
        sources={sources}
        onSourcesChange={setSources}
        stopFirst={stopFirst}
        onStopFirstChange={setStopFirst}
        autoNew={autoNew}
        onAutoNewChange={setAutoNew}
        rowCount={rows.length}
        price={priceOf("epost")}
        busy={savingWaterfall || epostRunning}
        onBack={() => setPanel({ view: "list" })}
        onSave={saveWaterfall}
      />
    )
  } else {
    sheetContent = (
      <EnrichmentList
        query={catQuery}
        onQueryChange={setCatQuery}
        searchRef={catSearch}
        added={enrich.map((c) => c.key)}
        priceOf={priceOf}
        actions={destinations.map((d) => ({
          key: crmKey(d.provider),
          label: `Send to ${d.label}`,
        }))}
        onPick={(key) =>
          crmProviderOf(key)
            ? addCrmColumn(key)
            : key === "epost"
              ? setPanel({ view: "config" })
              : addEnrichment(key)
        }
      />
    )
  }

  // What the chat knows about the table: the numbers the answers build on.
  const chatCtx: Ctx = {
    rader: rows.length,
    passer: rows.filter((r) => r.cells.passer?.v?.startsWith("Yes")).length,
    medLeder: rows.filter(
      (r) => r.cells.passer?.v?.startsWith("Yes") && r.cells.leder?.s === "ok"
    ).length,
    harEpost: enrich.some((c) => c.key === "epost"),
    topp: rows
      .filter((r) => r.company.omsetning > 0)
      .sort((a, b) => b.company.omsetning - a.company.omsetning)
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        navn: r.company.navn || "Untitled",
        verdi: `NOK ${nok.format(r.company.omsetning)}M`,
      })),
    epostKr: priceOf("epost") || 2,
  }
  const onChatAction = (a: AsstAction) => {
    if (a.type === "open-row") {
      show({ view: "record", rowId: a.id })
      return
    }
    // The rows that fit first, then the rest, in the order the table shows.
    const ordered = [
      ...visible.filter((r) => r.cells.passer?.v?.startsWith("Yes")),
      ...visible.filter((r) => !r.cells.passer?.v?.startsWith("Yes")),
    ]
    addEnrichment(
      a.key,
      ordered.slice(0, a.rows).map((r) => r.id)
    )
  }

  /*
   * "Runs itself": the flow read from the columns (lib/workbook/flow.ts).
   * The line sits under the toolbar when the table has a signal or a
   * column that can run by itself.
   */
  const flowHeaders = new Map(columns.map((x) => [x.id, x.header]))
  // Saved order first, then columns added since.
  const ids = columns.map((c) => c.id)
  const columnOrder = [
    ...order.filter((id) => ids.includes(id)),
    ...ids.filter((id) => !order.includes(id)),
  ]
  const changeOrder = (next: string[]) => {
    setOrder(next)
    saveOrder(next)
  }
  const place = (key: string) => columnOrder.indexOf(key)
  const flow = flowSteps({
    columns: [...enrich].sort((a, b) => place(a.key) - place(b.key)),
    autoRun: autoCfg,
    priceOf,
    conditionOf: (key) =>
      runIf[key] ? runIfText(runIf[key]!, flowHeaders) : null,
    hitsOf: (key) => rows.filter((r) => r.cells[key]?.s === "ok").length,
  }).map((s, _i, all) => {
    // "X is not empty" on another step is the dependency the sheet lets you pick.
    const cond = runIf[s.key]
    const dependsOn =
      cond?.operator === "notEmpty" && all.some((x) => x.key === cond.column)
        ? cond.column
        : null
    return { ...s, dependsOn }
  })

  /** The steps in a new order: their columns swap places in the table. */
  const reorderFlow = (keys: string[]) => {
    changeOrder(reorderColumns(columnOrder, keys))
    // A condition can only look at a step that comes before.
    clearRunIf(
      brokenConditions(
        keys,
        (key) => flow.find((s) => s.key === key)?.dependsOn ?? null
      )
    )
  }

  /** A plan (from a sentence or a template) becomes a signal and columns. */
  const applyPlan = async (plan: FlowPlan): Promise<string | null> => {
    // Sending out of Signalt happens without anyone looking at the rows: ask first.
    if (sendsOut(plan).length) {
      const go = await new Promise<boolean>((resolve) =>
        setConfirmSend({ plan, resolve })
      )
      setConfirmSend(null)
      if (!go) return "Cancelled. Nothing was changed."
    }
    const r = await applyFlowPlan(slug, plan).catch(() => ({
      ok: false as const,
      error: "Check your connection and try again.",
      added: [] as string[],
    }))
    const now = new Date().toISOString()
    const items = catalog.flatMap((g) => g.items)
    setEnrich((cs) => [
      ...cs,
      ...plan.steps
        .filter((st) => r.added.includes(st.key))
        .filter((st) => !cs.some((c) => c.key === st.key))
        .map((st) => {
          const item = items.find((i) => i.key === st.key)
          return {
            key: st.key,
            label: st.label,
            icon: item?.icon ?? iconFor(st.key),
            src: item?.src ?? "Handling",
            kr: priceOf(st.key),
            width: 160,
          }
        }),
    ])
    if (!r.ok) {
      // The columns that got added stay in the table. Trying again is safe.
      const n = r.added.length
      return n
        ? `${r.error} ${n} ${n === 1 ? "column was" : "columns were"} added. Try again, nothing gets duplicated.`
        : r.error
    }
    // The server keeps a weekly cap that's already set, and otherwise sets the lowest.
    setAutoCfg((m) => ({
      ...Object.fromEntries(
        plan.steps.map((st) => [
          st.key,
          { weekly: AUTO_RUN_WEEKLY[0], since: now },
        ])
      ),
      ...m,
    }))
    setRunIfState((m) => ({
      ...m,
      ...Object.fromEntries(
        plan.steps.flatMap((st) => (st.runIf ? [[st.key, st.runIf]] : []))
      ),
    }))
    setFlowOpen(true)
    if (r.signalId) {
      router.refresh()
      appToast("Signal connected to the table", {
        description: "Reload the page to see the companies it added.",
        action: { label: "Reload", onAction: () => location.reload() },
      })
    }
    return null
  }
  const describeFlow = async (
    text: string
  ): Promise<FlowDescribeResult | null> => {
    const plan = readFlow(text)
    if (isEmptyPlan(plan)) return null
    const error = await applyPlan(plan)
    const where = describeFilters(
      parseFilters(Object.fromEntries(new URLSearchParams(plan.search)))
    )
    return {
      started: error
        ? null
        : plan.kinds.map(signalKindLabel).join(" and ") || null,
      where: error
        ? null
        : // No filters describe as the bare default ("Companies").
          where === describeFilters(parseFilters({}))
          ? "all companies"
          : where,
      steps: error ? 0 : plan.steps.length,
      notes: error
        ? [error]
        : [
            ...plan.added,
            ...plan.notes,
            ...(plan.ignored ? [`Didn't understand "${plan.ignored}".`] : []),
          ],
    }
  }
  // Templates with HubSpot only show when HubSpot is connected.
  const hasHubspot = destinations.some((d) => d.provider === "hubspot")
  const flowTemplates = FLOW_TEMPLATES.filter(
    (t) => hasHubspot || !t.plan.steps.some((st) => st.key === "crm-hubspot")
  ).map((t) => ({
    id: t.id,
    name: t.name,
    line: t.line,
    price: t.plan.steps.reduce((n, st) => n + priceOf(st.key), 0),
    icons: [
      Radar01Icon,
      ...t.plan.steps.map(
        (st) =>
          catalog.flatMap((g) => g.items).find((i) => i.key === st.key)?.icon ??
          iconFor(st.key)
      ),
    ],
    chain: t.plan.steps.map((st) => st.label).join(", "),
  }))

  const cities = useMemo(
    () =>
      [...new Set(rows.map((r) => r.company.kommune).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, "nb")
      ),
    [rows]
  )
  const agentColumns = useMemo<AgentColumn[]>(
    () => [
      {
        id: "navn",
        header: "Company",
        type: "text",
        aliases: ["name", "company", "selskap", "firma"],
      },
      {
        id: "domene",
        header: "Domain",
        type: "domain",
        aliases: ["domain", "website", "nettside"],
      },
      {
        id: "orgnr",
        header: "Org no.",
        type: "text",
        aliases: ["org", "orgnr", "organisasjonsnummer"],
      },
      {
        id: "kommune",
        header: "City",
        type: "text",
        aliases: ["city", "by", "location", "sted"],
        values: cities,
      },
      {
        id: "fase",
        header: "Stage",
        type: "tag",
        aliases: ["stage", "fase", "status"],
        values: [...faser],
      },
      {
        id: "omsetning",
        header: "Revenue",
        type: "currency",
        aliases: ["revenue", "arr", "turnover"],
      },
    ],
    [cities]
  )
  const projectRow = (r: WRow): AgentRow => ({
    id: r.id,
    navn: r.company.navn,
    domene: r.company.domene,
    orgnr: r.company.orgnr,
    kommune: r.company.kommune,
    fase: r.company.fase,
    omsetning: r.company.omsetning,
  })
  const agent = useTableWebMCP({
    columns: agentColumns,
    getSnapshot: () => {
      const q = queryRef.current.trim().toLowerCase()
      const source = rowsRef.current.filter((r) => {
        if (!q) return true
        const c = r.company
        return `${c.navn} ${c.domene} ${c.orgnr}`.toLowerCase().includes(q)
      })
      return {
        rows: source.map(projectRow),
        filters: filtersRef.current,
        sort: sortRef.current,
      }
    },
    setFilters: (next: AgentFilter[]) => {
      filtersRef.current = next
      setFilters(next)
    },
    setSort: (next: AgentSort) => {
      sortRef.current = next
      setColumnSort(next)
      // The toolbar sort would reorder the rows again. Leave that path off.
      setSort("ingen")
    },
    addRow: (values) => {
      const text = (key: string) => {
        const value = values[key]
        return value == null ? "" : String(value)
      }
      const num = (key: string) =>
        typeof values[key] === "number" ? (values[key] as number) : 0
      const id = crypto.randomUUID()
      const company = emptyCompany(id)
      company.navn = text("navn")
      company.domene = text("domene")
      company.orgnr = text("orgnr")
      company.kommune = text("kommune")
      company.fase = (text("fase") || "New") as WRow["company"]["fase"]
      company.omsetning = num("omsetning")
      company.ansatte = num("ansatte")
      const row: WRow = {
        id,
        company,
        extra: {},
        cells: Object.fromEntries(
          enrich.map((c) => [
            c.key,
            c.key === "omsetning" && company.omsetning
              ? {
                  s: "ok" as const,
                  v: `NOK ${nok.format(company.omsetning)}M`,
                  src: "Regnskap",
                }
              : { s: "idle" as const },
          ])
        ),
      }
      const next = [...rowsRef.current, row]
      rowsRef.current = next
      setRows(next)
      return projectRow(row)
    },
  })
  useScrollSortedColumn(columnSort)
  const agentShown = visibleRows(
    {
      rows: rows.map(projectRow),
      filters,
      sort: columnSort,
    },
    agentColumns
  )

  const showFlow = hasSources || enrich.length > 0

  return (
    <ChatOpenProvider>
      <TablePage
        className="wbk-root"
        data-table-agent=""
        data-visible={agentShown.length}
        data-sort={
          columnSort ? `${columnSort.columnId}:${columnSort.direction}` : ""
        }
        data-filters={filters
          .map((filter) => `${filter.columnId}:${filter.operator}:${filter.value}`)
          .join("|")}
        data-first={String(agentShown[0]?.navn ?? "")}
      >
        <WorkbookToolbar
          autoRun={autoRun}
          onAutoRunChange={setAutoRun}
          view={view}
          onViewChange={setView}
          totalCols={totalCols}
          hidden={hidden}
          onHiddenChange={setHidden}
          extraInputs={extraInputs}
          enrich={enrich}
          visibleCount={visible.length}
          rowCount={rows.length}
          onlyEmail={onlyEmail}
          onOnlyEmailChange={setOnlyEmail}
          sort={sort}
          onSortChange={(next) => {
            setSort(next)
            sortRef.current = null
            setColumnSort(null)
          }}
          query={query}
          onQueryChange={setQuery}
          enrichmentsOpen={
            open && (panel.view === "list" || panel.view === "config")
          }
          onToggleEnrichments={() => {
            if (open && panel.view === "list") setOpen(false)
            else show({ view: "list" })
          }}
          slug={data.slug}
          // "Filled from" comes first in the "Runs itself" line below.
          sources={showFlow ? [] : data.sources}
          signalCount={rows.filter((r) => r.signal).length}
          exportCounts={{
            rows: rows.length,
            ready: rows.filter(
              (r) => r.cells.epost?.s === "ok" && r.cells.leder?.s === "ok"
            ).length,
            columns: totalCols,
            visibleColumns: totalCols - hidden.length,
          }}
        />

        {showFlow && (
          <FlowLine
            steps={flow}
            open={flowOpen}
            onOpenChange={setFlowOpen}
            onWeeklyChange={setAuto}
          >
            {hasSources && <SignalSource sources={data.sources} />}
          </FlowLine>
        )}

        <ChatLayout
          panel={
            <AssistantPanel
              ctx={chatCtx}
              hasColumn={(key) => enrich.some((c) => c.key === key)}
              onAction={onChatAction}
            />
          }
        >
          <TablePageStage>
            <RecordTable
              aria-label={name}
              data={visible}
              getRowId={(r) => r.id}
              columns={columns}
              filters={filters}
              onFiltersChange={(next) => {
                filtersRef.current = next
                setFilters(next)
              }}
              sort={columnSort}
              onSortChange={(next) => {
                sortRef.current = next
                setColumnSort(next)
                if (next) setSort("ingen")
              }}
              hiddenColumns={hidden}
              onHiddenColumnsChange={setHidden}
              columnOrder={columnOrder}
              onColumnOrderChange={changeOrder}
              selection={selection}
              onSelectionChange={setSelection}
              openRowId={open && panel.view === "record" ? panel.rowId : null}
              onRowOpen={openRow}
              rowMenu={rowMenu}
              cellStatus={saving}
              empty={
                rows.length === 0 ? (
                  <div>
                    <p className="rec-empty-title">The table is empty</p>
                    <p className="rec-empty-text">
                      Add rows at the bottom, or send companies here from
                      company search.
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="rec-empty-title">No matching rows</p>
                    <p className="rec-empty-text">
                      The search, view or filters hide all {rows.length}{" "}
                      rows.
                    </p>
                    <button
                      type="button"
                      className="wbk-tbtn rec-empty-action"
                      onClick={() => {
                        setQuery("")
                        setView("standard")
                        setOnlyEmail(false)
                        filtersRef.current = []
                        sortRef.current = null
                        setFilters([])
                        setColumnSort(null)
                        setSort("ingen")
                      }}
                    >
                      Show all rows
                    </button>
                  </div>
                )
              }
              onCellOpen={(id, col) =>
                show({ view: "cell", rowId: id, key: col })
              }
              onCellCommit={(id, col, v) => {
                if (
                  col === "navn" ||
                  col === "domene" ||
                  col === "orgnr" ||
                  col === "fase" ||
                  col === "kommune"
                )
                  commitCompany(id, col as CompanyField, v)
                else {
                  setRows((rs) =>
                    rs.map((r) =>
                      r.id === id
                        ? { ...r, extra: { ...r.extra, [col]: String(v) } }
                        : r
                    )
                  )
                  saveCell(
                    id,
                    col,
                    updateRowField(slug, id, `x:${col}`, String(v))
                  )
                }
              }}
              addColumn={addColumnMenu}
            >
              <RecordTable.HeaderExtra>{coverage}</RecordTable.HeaderExtra>
              <RecordTable.Footer>
                <span className="wbk-addrow">
                  <button type="button" className="wbk-tbtn" onClick={addRows}>
                    <Icon icon={Add01Icon} size={13} />
                    Add
                  </button>
                  <NumberInput
                    value={addCount}
                    min={1}
                    max={100}
                    onValueChange={(v) =>
                      setAddCount(typeof v === "number" ? v : 1)
                    }
                  >
                    <NumberInputControl
                      className="wbk-numinput"
                      aria-label="Number of rows"
                      {...quietInput}
                    />
                  </NumberInput>
                  rows
                </span>
              </RecordTable.Footer>
            </RecordTable>

            {selection.length > 0 && (
              <TablePageActionBar aria-label="Selected rows">
                <span className="wbk-strong">
                  <NumberFlow value={selection.length} locales="en-US" /> selected
                </span>
                <Tip label="Clear selection">
                  <ToolbarButton
                    className="wbk-tbtn"
                    aria-label="Clear selection"
                    onClick={() => setSelection([])}
                  >
                    <Icon icon={Cancel01Icon} size={12} />
                  </ToolbarButton>
                </Tip>
                <ToolbarSeparator className="wbk-sep" />
                <ToolbarButton
                  className="wbk-tbtn"
                  onClick={() => {
                    // Sending to a CRM only happens when you ask for it, not here.
                    const cols = enrich.filter((c) => !crmProviderOf(c.key))
                    for (const c of cols) run(c.key, selection)
                    showToast(
                      `Running ${antallRader(selection.length)} in ${cols.length} columns`
                    )
                  }}
                >
                  Run selected
                </ToolbarButton>
                <ToolbarButton
                  className="wbk-tbtn"
                  onClick={() =>
                    showToast(`Sent ${selection.length} to Companies`)
                  }
                >
                  Send to Companies
                </ToolbarButton>
                <ToolbarButton
                  className="wbk-tbtn"
                  onClick={() => exportCsv(selection)}
                >
                  Export
                </ToolbarButton>
                {destinations.map((d) => {
                  const p =
                    crm.progress?.provider === d.provider ? crm.progress : null
                  return (
                    <ToolbarButton
                      key={d.provider}
                      className="wbk-tbtn"
                      aria-disabled={crm.progress !== null}
                      aria-busy={p !== null}
                      onClick={() =>
                        !crm.progress && void crm.send(d, selection)
                      }
                    >
                      {p && <Spinner size={12} />}
                      {p ? (
                        <>
                          Sending… <NumberFlow value={p.done} locales="en-US" />/
                          <NumberFlow value={p.total} locales="en-US" />
                        </>
                      ) : (
                        `Send to ${d.label}`
                      )}
                    </ToolbarButton>
                  )
                })}
                <ToolbarButton
                  className="wbk-tbtn"
                  data-variant="danger"
                  onClick={() => setConfirmRows(selection)}
                >
                  Delete…
                </ToolbarButton>
              </TablePageActionBar>
            )}

            <AlertDialog
              open={confirmRows !== null}
              onOpenChange={(o) => {
                if (!o) setConfirmRows(null)
              }}
            >
              <AlertDialogBackdrop className="confirm-backdrop" />
              <AlertDialogContent className="confirm">
                <AlertDialogTitle className="confirm-title">
                  {confirmRows?.length === 1
                    ? `Delete ${rows.find((r) => r.id === confirmRows[0])?.company.navn || "this row"}?`
                    : `Delete ${confirmRows?.length ?? 0} rows?`}
                </AlertDialogTitle>
                <AlertDialogDescription className="confirm-text">
                  The rows and their cells are removed from the table. The
                  companies stay in Companies. This can't be undone.
                </AlertDialogDescription>
                <div className="confirm-actions">
                  <AlertDialogClose className="company-outline">
                    Cancel
                  </AlertDialogClose>
                  <AlertDialogClose
                    value="confirm"
                    className="confirm-danger"
                    onClick={() => confirmRows && deleteRowsNow(confirmRows)}
                  >
                    Delete
                  </AlertDialogClose>
                </div>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
              open={confirmSend !== null}
              onOpenChange={(o) => {
                // A promise settles only once, so "Turn on" (true) wins
                // over the close that follows.
                if (!o) confirmSend?.resolve(false)
              }}
            >
              <AlertDialogBackdrop className="confirm-backdrop" />
              <AlertDialogContent className="confirm">
                <AlertDialogTitle className="confirm-title">
                  {`Send new companies to ${
                    (confirmSend
                      ? sendsOut(confirmSend.plan)[0]?.label
                      : ""
                    )?.replace(/^Send to /, "") || "CRM"
                  } automatically?`}
                </AlertDialogTitle>
                <AlertDialogDescription className="confirm-text">
                  Every new company the signal adds to the table is sent to the
                  CRM without anyone looking at it first. Sending costs no
                  credits, so the weekly cap doesn't stop it.
                  {confirmSend &&
                  sendsOut(confirmSend.plan).some((s) => s.runIf)
                    ? " Only rows that meet the step's condition are sent."
                    : ""}{" "}
                  You can turn it off again on the step.
                </AlertDialogDescription>
                <div className="confirm-actions">
                  <AlertDialogClose className="company-outline">
                    Cancel
                  </AlertDialogClose>
                  <AlertDialogClose
                    value="confirm"
                    className="wbk-primary"
                    onClick={() => confirmSend?.resolve(true)}
                  >
                    Turn on
                  </AlertDialogClose>
                </div>
              </AlertDialogContent>
            </AlertDialog>

            <div aria-live="polite" className="wbk-toast-wrap">
              {toast && (
                <div key={toast} className="wbk-toast">
                  {toast}
                </div>
              )}
            </div>

            <Popover
              open={editingIf !== null}
              onOpenChange={(o) => {
                if (!o) setEditingIf(null)
              }}
            >
              {editingIf && ifColumn && (
                <PopoverContent
                  className="rec-pop rec-filter-pop"
                  align="start"
                  sideOffset={4}
                  anchor={editingIf.anchor ?? undefined}
                  initialFocus={prefersTouch() ? "none" : "[data-autofocus]"}
                >
                  <FilterEditor
                    key={`${editingIf.key}-${editingIf.column}`}
                    column={ifColumn}
                    initial={
                      runIf[editingIf.key]?.column === editingIf.column
                        ? runIf[editingIf.key]
                        : undefined
                    }
                    title={`Run ${labelOf(editingIf.key)} only when ${ifColumn.header}`}
                    submitLabel="Apply condition"
                    onApply={(operator, value) => {
                      setRunIf(editingIf.key, {
                        column: editingIf.column,
                        operator,
                        value,
                      })
                      setEditingIf(null)
                    }}
                  />
                </PopoverContent>
              )}
            </Popover>

            {showFlow && flowOpen && (
              <FlowPanel
                sources={data.sources}
                steps={flow}
                // "Website contact" runs one row at a time and can't
                // run by itself.
                candidates={flowCandidates(enrich, autoCfg).filter(
                  (c) => c.key !== "nettside"
                )}
                iconOf={(key) =>
                  enrich.find((c) => c.key === key)?.icon ?? TextIcon
                }
                priceOf={priceOf}
                expanded={flowExpanded}
                onExpandedChange={setFlowExpanded}
                onWeeklyChange={setAuto}
                // Lowest cap first. It can be raised in the step's sheet.
                onAdd={(key, at) => {
                  setAuto(key, autoCfg[key]?.weekly ?? AUTO_RUN_WEEKLY[0])
                  if (at === undefined) return
                  const keys = flow.map((s) => s.key).filter((k) => k !== key)
                  keys.splice(at, 0, key)
                  reorderFlow(keys)
                }}
                onReorder={reorderFlow}
                onConditionChange={(key, column) =>
                  setRunIf(
                    key,
                    column ? { column, operator: "notEmpty", value: "" } : null
                  )
                }
                onDescribe={describeFlow}
                templates={flowTemplates}
                onTemplatePick={(id) => {
                  const t = FLOW_TEMPLATES.find((x) => x.id === id)
                  if (!t) return
                  void applyPlan(t.plan).then((error) => {
                    if (error) showToast(error)
                  })
                }}
                onClose={() => setFlowOpen(false)}
              />
            )}

            <Sheet open={open} onOpenChange={setOpen}>
              {sheetContent}
            </Sheet>
            <AgentChat
              variant="dock"
              webmcp={agent.webmcp}
              generation={agent.generation}
              definitions={agent.definitions}
              callTool={agent.callTool}
              modelContext={agent.modelContext}
            />
          </TablePageStage>
        </ChatLayout>

        <BottomBar
          name={name}
          sheetTab={sheetTab}
          onSheetTabChange={setSheetTab}
          pct={pct}
          running={running}
          credits={credits}
          onStop={stopAll}
          onAddSheet={() => showToast("New sheet")}
        />
      </TablePage>
    </ChatOpenProvider>
  )
}

/**
 * "Run on new rows" in the column menu: off, or a weekly cap in credits.
 * Applies to rows a signal adds after it's turned on.
 */
function AutoRunMenu({
  label,
  unit,
  value,
  onChange,
}: {
  label: string
  /** Price per row. 0: free, so no cap is needed. */
  unit: number
  value: number | null
  onChange: (weekly: number | null) => void
}) {
  const options: { v: number; text: string; hint?: string }[] =
    unit > 0
      ? AUTO_RUN_WEEKLY.map((w) => ({
          v: w,
          text: `Max ${nok.format(w)} credits a week`,
          hint: `about ${nok.format(Math.floor(w / unit))} rows`,
        }))
      : [{ v: AUTO_RUN_WEEKLY[0], text: "On", hint: "free" }]
  return (
    <MenuSub>
      <MenuSubTrigger className="rec-item">
        <Icon icon={RefreshIcon} size={12} className="rec-item-icon" />
        Run on new rows
        <span className="wbk-menu-state">{value === null ? "Off" : "On"}</span>
        <Icon icon={ArrowRight01Icon} size={12} className="rec-item-ind" />
      </MenuSubTrigger>
      <MenuSubContent className="rec-pop" sideOffset={4}>
        <MenuRadioGroup
          value={value === null ? "av" : String(value)}
          onValueChange={(v) => onChange(v === "av" ? null : Number(v))}
        >
          <MenuGroupLabel className="rec-label wbk-auto-label">
            New rows from signals run {label} automatically
          </MenuGroupLabel>
          <MenuRadioItem value="av" className="rec-item">
            Off
            <MenuItemIndicator className="rec-item-ind">
              <Icon icon={Tick02Icon} />
            </MenuItemIndicator>
          </MenuRadioItem>
          {options.map((o) => (
            <MenuRadioItem key={o.v} value={String(o.v)} className="rec-item">
              {o.text}
              {o.hint && <span className="wbk-menu-hint">{o.hint}</span>}
              <MenuItemIndicator className="rec-item-ind">
                <Icon icon={Tick02Icon} />
              </MenuItemIndicator>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuSubContent>
    </MenuSub>
  )
}

/**
 * "Only run if" in the column menu: one condition on another column.
 * Pick the column here; operator and value are set in the filter form under
 * the column header, the same one "Filter" uses.
 */
function RunIfMenu({
  label,
  value,
  text,
  columns,
  onPick,
  onClear,
}: {
  label: string
  value: RunIf | null
  /** The condition in words, when there is one. */
  text: string | null
  columns: { id: string; header: string }[]
  onPick: (column: string) => void
  onClear: () => void
}) {
  return (
    <MenuSub>
      <MenuSubTrigger className="rec-item">
        <Icon icon={FilterHorizontalIcon} size={12} className="rec-item-icon" />
        Only run if
        <span className="wbk-menu-state">{value ? "On" : "Off"}</span>
        <Icon icon={ArrowRight01Icon} size={12} className="rec-item-ind" />
      </MenuSubTrigger>
      <MenuSubContent className="rec-pop wbk-runif-pop" sideOffset={4}>
        {value && text && (
          <>
            <MenuGroup>
              <MenuGroupLabel className="rec-label wbk-auto-label">
                Runs {label} only when {text}
              </MenuGroupLabel>
              <MenuItem
                className="rec-item"
                onSelect={() => onPick(value.column)}
              >
                Edit condition
              </MenuItem>
              <MenuItem className="rec-item" onSelect={onClear}>
                Remove condition
              </MenuItem>
            </MenuGroup>
            <MenuSeparator className="rec-sep" />
          </>
        )}
        <MenuGroup>
          <MenuGroupLabel className="rec-label wbk-auto-label">
            Run {label} only when column…
          </MenuGroupLabel>
          {columns.map((c) => (
            <MenuItem
              key={c.id}
              className="rec-item"
              onSelect={() => onPick(c.id)}
            >
              {c.header}
            </MenuItem>
          ))}
        </MenuGroup>
      </MenuSubContent>
    </MenuSub>
  )
}
