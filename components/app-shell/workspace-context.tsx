"use client"

import { createContext, use, type ReactNode } from "react"

import type { SideTable } from "./nav"

/*
 * The workspace the shell shows: the name in the menu and the tables in the
 * sidebar and breadcrumbs. Read from the database in the dashboard layout.
 */

export type ShellWorkspace = {
  name: string
  tables: SideTable[]
  /** Archived tables: not in the sidebar, but breadcrumbs and ⌘K know them. */
  archived: SideTable[]
  /** Unseen new matches in saved signals, like in the bell. */
  signalNews: number
  /** Tables with subpages expanded in the sidebar, from the cookie. */
  openTables: string[]
}

const WorkspaceContext = createContext<ShellWorkspace | null>(null)

export function WorkspaceProvider({
  value,
  children,
}: {
  value: ShellWorkspace
  children: ReactNode
}) {
  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}

export function useShellWorkspace() {
  const ctx = use(WorkspaceContext)
  if (!ctx) throw new Error("useShellWorkspace must be used inside AppShell")
  return ctx
}
