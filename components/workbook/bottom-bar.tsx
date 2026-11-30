"use client"

/* The bottom bar: sheet tabs, progress, Stop and History. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import { Add01Icon } from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Tabs, TabsList, TabsTab } from "@ui-sdk/react/tabs"

import { nok } from "@/lib/demo/companies"

import { Icon } from "./ui"

export function BottomBar({
  name,
  sheetTab,
  onSheetTabChange,
  pct,
  running,
  credits,
  onStop,
  onAddSheet,
}: {
  name: string
  sheetTab: string
  onSheetTabChange: (v: string) => void
  pct: number
  running: boolean
  credits: number
  onStop: () => void
  onAddSheet: () => void
}) {
  return (
    <div className="wbk-bottom">
      <Tabs value={sheetTab} onValueChange={(v) => onSheetTabChange(String(v))}>
        <TabsList aria-label="Sheets" className="wbk-sheettabs">
          <TabsTab value="oversikt" className="wbk-sheettab">
            Overview
          </TabsTab>
          <TabsTab value="tabell" className="wbk-sheettab">
            {name}
          </TabsTab>
        </TabsList>
      </Tabs>
      <button type="button" className="wbk-tbtn" onClick={onAddSheet}>
        <Icon icon={Add01Icon} size={12} />
        Add
      </button>
      <span className="wbk-grow" />
      <span className="wbk-progress-wrap">
        <span className="wbk-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <span className="wbk-num">{pct}% of table done</span>
      </span>
      <button
        type="button"
        className="company-outline"
        disabled={!running}
        onClick={onStop}
      >
        Stop
      </button>
      <Menu>
        <MenuTrigger className="wbk-tbtn">History</MenuTrigger>
        <MenuContent className="rec-pop" side="top" align="end" sideOffset={6}>
          <MenuGroup>
            <MenuGroupLabel className="rec-label">
              Recent runs · {nok.format(credits)} credits left
            </MenuGroupLabel>
            {[
              ["Email (waterfall)", "30 rows · 52 cr", "Today 09:14"],
              ["CEO", "30 rows · free", "Yesterday 16:02"],
              ["Good fit?", "20 rows · 20 cr", "Mon 11:40"],
            ].map(([a, b, d]) => (
              <MenuItem key={a} className="rec-item wbk-history">
                <span>{a}</span>
                <span className="wbk-small">
                  {b} · {d}
                </span>
              </MenuItem>
            ))}
          </MenuGroup>
        </MenuContent>
      </Menu>
    </div>
  )
}
