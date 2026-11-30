"use client"

/* The toolbar above the workbook. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import {
  ArrowDown01Icon,
  Building03Icon,
  FilterHorizontalIcon,
  HashtagIcon,
  Link01Icon,
  Search01Icon,
  Sorting01Icon,
  Tag01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import {
  Toolbar,
  ToolbarButton,
  ToolbarInput,
  ToolbarSeparator,
} from "@ui-sdk/react/toolbar"

import { quietInput } from "@/lib/hooks/touch"

import type { Dispatch, SetStateAction } from "react"
import { type EnrichCol, type InputCol } from "./model"
import { TablePageToolbar } from "@/components/page/table-page"
import { Icon, Tip, LabeledSwitch } from "./ui"
import { ChatToggle } from "./assistant/open-state"
import { ExportPopover, type ExportCounts } from "./export-popover"
import { SignalSource, type TableSource } from "./signal-source"

export type ToolbarView = "standard" | "mangler" | "klar" | "signaler"
export type ToolbarSort = "ingen" | "navn" | "omsetning" | "passer"

export function WorkbookToolbar({
  autoRun,
  onAutoRunChange,
  view,
  onViewChange,
  totalCols,
  hidden,
  onHiddenChange,
  extraInputs,
  enrich,
  visibleCount,
  rowCount,
  onlyEmail,
  onOnlyEmailChange,
  sort,
  onSortChange,
  query,
  onQueryChange,
  enrichmentsOpen,
  onToggleEnrichments,
  slug,
  exportCounts,
  sources,
  signalCount,
}: {
  autoRun: boolean
  onAutoRunChange: (v: boolean) => void
  view: ToolbarView
  onViewChange: (v: ToolbarView) => void
  totalCols: number
  hidden: string[]
  onHiddenChange: Dispatch<SetStateAction<string[]>>
  extraInputs: InputCol[]
  enrich: EnrichCol[]
  visibleCount: number
  rowCount: number
  onlyEmail: boolean
  onOnlyEmailChange: (v: boolean) => void
  sort: ToolbarSort
  onSortChange: (v: ToolbarSort) => void
  query: string
  onQueryChange: (q: string) => void
  enrichmentsOpen: boolean
  onToggleEnrichments: () => void
  slug: string
  exportCounts: ExportCounts
  /** The signals that add new companies to the table. */
  sources: TableSource[]
  /** Rows where the company has an event in the last 14 days. */
  signalCount: number
}) {
  const viewLabel =
    view === "standard"
      ? "Default view"
      : view === "mangler"
        ? "Missing email"
        : view === "signaler"
          ? "With new signals"
          : "Ready to export"
  return (
    <TablePageToolbar>
      <LabeledSwitch checked={autoRun} onCheckedChange={onAutoRunChange}>
        Auto-run
      </LabeledSwitch>
      <Toolbar aria-label="Table tools" className="page-toolbar">
        <Menu>
          <ToolbarButton
            render={<MenuTrigger />}
            className="wbk-tbtn wbk-strong"
          >
            {viewLabel}
            <Icon icon={ArrowDown01Icon} size={12} />
          </ToolbarButton>
          <MenuContent className="rec-pop" align="start" sideOffset={4}>
            <MenuRadioGroup
              value={view}
              onValueChange={(v) => onViewChange(v as ToolbarView)}
            >
              <MenuGroupLabel className="rec-label">Views</MenuGroupLabel>
              {(
                [
                  ["standard", "Default view"],
                  ["mangler", "Missing email"],
                  ["klar", "Ready to export"],
                  // Only when some of the companies have something new.
                  ...(signalCount > 0 || view === "signaler"
                    ? ([["signaler", "With new signals"]] as const)
                    : []),
                ] as const
              ).map(([v, l]) => (
                <MenuRadioItem key={v} value={v} className="rec-item">
                  {l}
                  {v === "signaler" && (
                    <span className="wbk-menu-hint">{signalCount}</span>
                  )}
                  <MenuItemIndicator className="rec-item-ind">
                    <Icon icon={Tick02Icon} />
                  </MenuItemIndicator>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <Menu>
          <ToolbarButton render={<MenuTrigger />} className="wbk-tbtn">
            {totalCols - hidden.length}/{totalCols} columns
          </ToolbarButton>
          <MenuContent className="rec-pop" align="start" sideOffset={4}>
            <MenuGroup>
              <MenuGroupLabel className="rec-label">
                Visible columns
              </MenuGroupLabel>
              {[
                { key: "navn", label: "Company", icon: Building03Icon },
                { key: "domene", label: "Domain", icon: Link01Icon },
                { key: "orgnr", label: "Org no.", icon: HashtagIcon },
                { key: "fase", label: "Stage", icon: Tag01Icon },
                ...extraInputs,
                ...enrich,
              ].map((c) => (
                <MenuCheckboxItem
                  key={c.key}
                  value={c.key}
                  className="rec-item"
                  disabled={c.key === "navn"}
                  checked={!hidden.includes(c.key)}
                  onCheckedChange={(on) =>
                    onHiddenChange((h) =>
                      on ? h.filter((x) => x !== c.key) : [...h, c.key]
                    )
                  }
                >
                  <Icon icon={c.icon} className="rec-item-icon" />
                  {c.label}
                  <MenuItemIndicator className="rec-item-ind">
                    <Icon icon={Tick02Icon} />
                  </MenuItemIndicator>
                </MenuCheckboxItem>
              ))}
            </MenuGroup>
          </MenuContent>
        </Menu>
        <span className="wbk-num wbk-muted page-count">
          {visibleCount}/{rowCount} rows
        </span>
        <SignalSource sources={sources} />
        <Menu>
          <Tip label="Filter">
            <ToolbarButton
              render={<MenuTrigger />}
              className="wbk-tbtn"
              aria-label="Filter"
              data-on={onlyEmail ? "" : undefined}
            >
              <Icon icon={FilterHorizontalIcon} size={13} />
            </ToolbarButton>
          </Tip>
          <MenuContent className="rec-pop" align="start" sideOffset={4}>
            <MenuGroup>
              <MenuGroupLabel className="rec-label">Filter</MenuGroupLabel>
              <MenuCheckboxItem
                value="epost"
                className="rec-item"
                checked={onlyEmail}
                onCheckedChange={onOnlyEmailChange}
              >
                Only rows with email
                <MenuItemIndicator className="rec-item-ind">
                  <Icon icon={Tick02Icon} />
                </MenuItemIndicator>
              </MenuCheckboxItem>
            </MenuGroup>
          </MenuContent>
        </Menu>
        <Menu>
          <Tip label="Sort">
            <ToolbarButton
              render={<MenuTrigger />}
              className="wbk-tbtn"
              aria-label="Sort"
              data-on={sort !== "ingen" ? "" : undefined}
            >
              <Icon icon={Sorting01Icon} size={13} />
            </ToolbarButton>
          </Tip>
          <MenuContent className="rec-pop" align="start" sideOffset={4}>
            <MenuRadioGroup
              value={sort}
              onValueChange={(v) => onSortChange(v as ToolbarSort)}
            >
              <MenuGroupLabel className="rec-label">
                Sort by
              </MenuGroupLabel>
              {(
                [
                  ["ingen", "None"],
                  ["navn", "Company A–Z"],
                  ["omsetning", "Revenue, highest first"],
                  ["passer", "Good fit, best first"],
                ] as const
              ).map(([v, l]) => (
                <MenuRadioItem key={v} value={v} className="rec-item">
                  {l}
                  <MenuItemIndicator className="rec-item-ind">
                    <Icon icon={Tick02Icon} />
                  </MenuItemIndicator>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <span className="page-search page-search-sm">
          <Icon icon={Search01Icon} size={12} className="wbk-muted" />
          <ToolbarInput
            type="search"
            enterKeyHint="search"
            {...quietInput}
            value={query}
            placeholder="Search table"
            aria-label="Search table"
            className="page-search-input"
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </span>
        <ToolbarSeparator className="wbk-grow" />
        <ExportPopover slug={slug} counts={exportCounts} />
        <ChatToggle />
        <ToolbarButton
          className="company-outline"
          aria-pressed={enrichmentsOpen}
          onClick={onToggleEnrichments}
        >
          Enrichments
        </ToolbarButton>
      </Toolbar>
    </TablePageToolbar>
  )
}
