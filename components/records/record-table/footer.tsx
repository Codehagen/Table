"use client"

/* The Calculate row: one menu per column (count, empty, sums …), computed over visible rows. */

import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@ui-sdk/react/menu"

import { aggLabel, aggregate, aggShort, cx, isNum } from "./logic"
import { Icon } from "./parts"
import type { Aggregate, RecordColumn } from "./types"

export function AggregateRow<T>({
  columns,
  rows,
  aggs,
  trailing,
  onChange,
}: {
  columns: RecordColumn<T>[]
  rows: T[]
  aggs: Record<string, Aggregate>
  trailing: boolean
  onChange: (columnId: string, kind: Aggregate) => void
}) {
  return (
    <tfoot className="rec-foot">
      <tr>
        <td
          className="rec-td rec-sticky"
          style={{ left: 0 }}
          aria-hidden="true"
        />
        {columns.map((c, ci) => {
          const kind =
            aggs[c.id] ?? c.aggregate ?? (ci === 0 ? "count" : "none")
          const val = aggregate(kind, c, rows)
          const opts: Aggregate[] = [
            "none",
            "count",
            "empty",
            "filled",
            "percentFilled",
            ...(isNum(c.type) ? (["sum", "avg", "min", "max"] as const) : []),
          ]
          return (
            <td
              key={c.id}
              className={cx("rec-td", ci === 0 && "rec-sticky")}
              style={ci === 0 ? { left: 32 } : undefined}
            >
              <Menu>
                <MenuTrigger
                  className={cx("rec-calc", isNum(c.type) && "rec-num")}
                  data-empty={val ? undefined : ""}
                  data-first={ci === 0 ? "" : undefined}
                  aria-label={`Calculate for ${c.header}`}
                >
                  {val ? (
                    <>
                      <span>{aggShort[kind]}</span>
                      <span className="rec-calc-val">{val}</span>
                    </>
                  ) : (
                    <>
                      Calculate
                      <Icon icon={ArrowDown01Icon} size={12} />
                    </>
                  )}
                </MenuTrigger>
                <MenuContent
                  className="rec-pop"
                  side="top"
                  align="start"
                  sideOffset={4}
                >
                  <MenuRadioGroup
                    value={kind}
                    onValueChange={(v) => onChange(c.id, v as Aggregate)}
                  >
                    <MenuGroupLabel className="rec-label">
                      Calculate · {c.header}
                    </MenuGroupLabel>
                    {opts.map((o) => (
                      <MenuRadioItem key={o} value={o} className="rec-item">
                        {aggLabel[o]}
                        <MenuItemIndicator className="rec-item-ind">
                          <Icon icon={Tick02Icon} />
                        </MenuItemIndicator>
                      </MenuRadioItem>
                    ))}
                  </MenuRadioGroup>
                </MenuContent>
              </Menu>
            </td>
          )
        })}
        {trailing && <td className="rec-td" aria-hidden="true" />}
        <td className="rec-td rec-fill" aria-hidden="true" />
      </tr>
    </tfoot>
  )
}
