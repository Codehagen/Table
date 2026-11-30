"use client"

/* Enrichments: searchable list with sources and prices. */

/*
 * Workbook: a Clay-style table where columns enrich the rows from sources
 * (Brreg, Proff, financials, email waterfall, prompt). Built from RecordTable,
 * Sheet, CompanySheetContent and the cells in components/records.
 *
 * Runs are simulated against demo data (lib/demo/companies.ts) until the jobs
 * and tables live in the database. Credits are charged via useCredits().
 */

import {
  DatabaseSync01Icon,
  Search01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { Input } from "@ui-sdk/react/input"

import { SheetBody, SheetHeader, SheetTitle } from "@/components/sheet/sheet"
import { quietInput } from "@/lib/hooks/touch"

import type { Ref } from "react"
import "@/components/page/page.css"

import { catalog } from "./model"
import { Icon } from "./ui"

export function EnrichmentList({
  query,
  onQueryChange,
  searchRef,
  added,
  priceOf,
  onPick,
  actions = [],
}: {
  query: string
  onQueryChange: (q: string) => void
  searchRef: Ref<HTMLInputElement>
  /** Enrichments that are already columns (get a check). */
  added: string[]
  /** Price per row from the price list. */
  priceOf: (key: string) => number
  onPick: (key: string) => void
  /** Actions: the CRMs the workspace is connected to, like "Send to HubSpot". */
  actions?: { key: string; label: string }[]
}) {
  return (
    <>
      <SheetHeader>
        <Icon icon={DatabaseSync01Icon} size={16} className="wbk-muted" />
        <SheetTitle>Enrichments</SheetTitle>
      </SheetHeader>
      <SheetBody>
        <div className="wbk-panel wbk-panel-tight">
          <span className="page-search">
            <Icon icon={Search01Icon} size={13} className="wbk-muted" />
            <Input
              ref={searchRef}
              type="search"
              enterKeyHint="search"
              {...quietInput}
              value={query}
              placeholder="Search enrichments"
              aria-label="Search enrichments"
              className="page-search-input"
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </span>
          {actions.some((a) =>
            a.label.toLowerCase().includes(query.trim().toLowerCase())
          ) && (
            <div>
              <div className="wbk-group">Actions</div>
              {actions
                .filter((a) =>
                  a.label.toLowerCase().includes(query.trim().toLowerCase())
                )
                .map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    className="wbk-opt"
                    onClick={() => onPick(a.key)}
                  >
                    {a.label}
                    {added.includes(a.key) && (
                      <Icon icon={Tick02Icon} size={12} className="wbk-ok" />
                    )}
                    <span className="wbk-cost">Free</span>
                  </button>
                ))}
            </div>
          )}
          {catalog.map((g) => {
            const items = g.items.filter((i) =>
              i.label.toLowerCase().includes(query.trim().toLowerCase())
            )
            if (!items.length) return null
            return (
              <div key={g.group}>
                <div className="wbk-group">{g.group}</div>
                {items.map((i) => (
                  <button
                    key={i.key}
                    type="button"
                    className="wbk-opt"
                    onClick={() => onPick(i.key)}
                  >
                    {i.label}
                    {added.includes(i.key) && (
                      <Icon icon={Tick02Icon} size={12} className="wbk-ok" />
                    )}
                    <span className="wbk-cost">
                      {priceOf(i.key) ? `${priceOf(i.key)} cr` : "Free"}
                    </span>
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      </SheetBody>
    </>
  )
}
