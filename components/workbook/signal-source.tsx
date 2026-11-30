"use client"

/*
 * "Filled from <signal>" in the toolbar: where new rows come from, with
 * pause and disconnect. Nothing is deleted; rows already added stay.
 */

import { ArrowDown01Icon, Radar01Icon } from "@hugeicons/core-free-icons"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { ToolbarButton } from "@ui-sdk/react/toolbar"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { BASE } from "@/components/app-shell/nav"
import { toast } from "@/components/app-shell/toasts"
import {
  disconnectSignalTable,
  setSignalPaused,
} from "@/lib/data/signal-actions"

import { Icon } from "./ui"

export type TableSource = { id: string; name: string; paused: boolean }

export function SignalSource({ sources }: { sources: TableSource[] }) {
  const router = useRouter()
  const [, start] = useTransition()
  // The change shows right away; the server catches up.
  const [local, setLocal] = useState(sources)
  const [was, setWas] = useState(sources)
  if (sources !== was) {
    setWas(sources)
    setLocal(sources)
  }
  if (!local.length) return null
  const allPaused = local.every((s) => s.paused)
  const label = local.length === 1 ? local[0]!.name : `${local.length} signals`

  const act = (
    s: TableSource,
    next: TableSource | null,
    fn: () => Promise<{ ok: boolean; error?: string }>,
    done: string
  ) => {
    const before = local
    setLocal((l) =>
      next
        ? l.map((x) => (x.id === s.id ? next : x))
        : l.filter((x) => x.id !== s.id)
    )
    start(async () => {
      const r = await fn().catch(() => ({ ok: false, error: "Check your connection." }))
      if (!r.ok) {
        setLocal(before)
        toast(r.error ?? "Couldn't save the change")
        return
      }
      toast(done)
      router.refresh()
    })
  }

  return (
    <Menu>
      <ToolbarButton
        render={<MenuTrigger />}
        className="wbk-tbtn wbk-source"
        data-paused={allPaused ? "" : undefined}
      >
        <Icon icon={Radar01Icon} size={12} />
        <span className="wbk-source-text">
          {allPaused ? "Paused:" : "Filled from"} {label}
        </span>
        <Icon icon={ArrowDown01Icon} size={12} />
      </ToolbarButton>
      <MenuContent className="rec-pop" align="start" sideOffset={4}>
        {local.map((s, i) => (
          <MenuGroup key={s.id}>
            {i > 0 && <MenuSeparator className="rec-sep" />}
            <MenuGroupLabel className="rec-label">
              {s.paused ? "Paused" : "Adding new companies"}: {s.name}
            </MenuGroupLabel>
            <MenuItem
              className="rec-item"
              render={<Link href={`${BASE}/signaler?signal=${s.id}`} />}
            >
              Open signal
            </MenuItem>
            <MenuItem
              className="rec-item"
              onSelect={() =>
                act(
                  s,
                  { ...s, paused: !s.paused },
                  () => setSignalPaused(s.id, !s.paused),
                  s.paused
                    ? `${s.name} is adding new companies again`
                    : `${s.name} is paused. The rows stay.`
                )
              }
            >
              {s.paused ? "Resume" : "Pause"}
            </MenuItem>
            <MenuItem
              className="rec-item"
              onSelect={() =>
                act(
                  s,
                  null,
                  () => disconnectSignalTable(s.id),
                  `${s.name} no longer adds companies here. The rows stay.`
                )
              }
            >
              Stop adding here
            </MenuItem>
          </MenuGroup>
        ))}
      </MenuContent>
    </Menu>
  )
}
