"use client"

import {
  Add01Icon,
  ArrowRight01Icon,
  Building03Icon,
  ComputerIcon,
  KeyboardIcon,
  Logout01Icon,
  Moon02Icon,
  MoreHorizontalIcon,
  Settings01Icon,
  SidebarLeftIcon,
  StarIcon,
  Task01Icon,
  Sun03Icon,
  Tick02Icon,
  UnfoldMoreIcon,
  UserAdd01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  useEffect,
  useState,
  useTransition,
  type ReactElement,
  type ReactNode,
} from "react"

import { SignaltMark } from "@/components/brand/signalt-mark"
import { Spinner } from "@/components/ui/spinner"
import { signOut } from "@/lib/auth-client"
import {
  archiveTable,
  duplicateTable,
  renameTable,
  setTableFavorite,
} from "@/lib/data/table-actions"

import {
  allTables,
  BASE,
  findLeads,
  OPEN_TABLES_COOKIE,
  orchestration,
  sideBottom,
  sideNav,
  SIDE_TABLES_MAX,
  tableStatus,
  tableTabs,
  type Icon,
  type NavItem,
  type SideTable,
} from "./nav"
import { TableIconPicker, type TableLook } from "./table-icon-picker"
import { tableIcon } from "./table-icons"
import { toast } from "./toasts"
import { useShellWorkspace } from "./workspace-context"

export type ShellUser = { name: string; email: string }

export function Ic({
  icon,
  size = 16,
  className = "i",
}: {
  icon: Icon
  size?: number
  className?: string
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.8}
      className={className}
      aria-hidden
    />
  )
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return (
    (
      (parts[0]?.[0] ?? "") +
      (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
    ).toUpperCase() || "?"
  )
}

const fail = (error: string) => {
  toast(error)
}

/** Shows the label as a tooltip when the sidebar is collapsed. */
function Tip({
  label,
  on,
  children,
}: {
  label: string
  on: boolean
  children: ReactElement
}) {
  return (
    <Tooltip delay={0} disabled={!on} type="label">
      <TooltipTrigger render={children} />
      <TooltipContent side="right" sideOffset={10} className="tip">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function isActive(pathname: string, href: string) {
  // Tables have their own rows, so "All tables" is only marked on the overview.
  if (href === BASE || href === `${BASE}/tabeller`) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SideLink({
  item,
  collapsed,
  pathname,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  pathname: string
  onNavigate: () => void
}) {
  const active = isActive(pathname, item.href)
  return (
    <Tip label={item.label} on={collapsed}>
      <Link
        href={item.href}
        className="sitem"
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? item.label : undefined}
        onClick={onNavigate}
      >
        <Ic icon={item.icon} />
        <span className="label">{item.label}</span>
        {item.beta ? <span className="badge">Beta</span> : null}
        {item.count ? (
          <span className={`ct${item.dot ? " dot" : ""}`}>{item.count}</span>
        ) : null}
      </Link>
    </Tip>
  )
}

/**
 * "Find leads": opens a flyout to the right, in both wide and narrow menu
 * (like Clay). No animation, it is used all the time. Marked when the path is
 * under one of its subitems.
 */
function Group({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="sgroup">
      <div className="sgroup-h">
        <span>{title}</span>
        {action}
      </div>
      {children}
    </div>
  )
}

/**
 * One table with subpages, like the projects in gr8r: the row links to the
 * table, the chevron (or → and ← on the row) shows and hides the subpages.
 * Opens by itself when you enter the table, but doesn't close when you leave.
 * Which ones are open is remembered in the OPEN_TABLES_COOKIE cookie. No
 * animation, it is used all the time.
 */
function TableItem({
  t,
  open,
  onOpenChange,
  collapsed,
  pathname,
  onNavigate,
}: {
  t: SideTable
  open: boolean
  onOpenChange: (open: boolean) => void
  collapsed: boolean
  pathname: string
  onNavigate: () => void
}) {
  const href = `${BASE}/tabeller/${t.id}`
  const inTable = pathname === href || pathname.startsWith(`${href}/`)
  const router = useRouter()
  const [renaming, setRenaming] = useState(false)
  // Shown until the server has sent the new name or favorite.
  const [name, setName] = useState<string | null>(null)
  const [fav, setFav] = useState<boolean | null>(null)
  const [busy, startAction] = useTransition()
  if (name !== null && name === t.name) setName(null)
  if (fav !== null && fav === t.fav) setFav(null)
  const shownName = name ?? t.name
  const shownFav = fav ?? t.fav
  // Icon and color from the picker, until the server has sent them.
  const [look, setLook] = useState<TableLook | null>(null)
  if (
    look &&
    (look.icon === undefined || look.icon === (t.icon ?? null)) &&
    (look.color === undefined || look.color === t.color)
  )
    setLook(null)
  const shownIcon = tableIcon(look?.icon !== undefined ? look.icon : t.icon)
  const shownColor = look?.color ?? t.color
  const [picking, setPicking] = useState(false)
  // Anchor for the icon picker: the row, as state so it can be read in render.
  const [row, setRow] = useState<HTMLDivElement | null>(null)

  const panelOpen = open && !collapsed
  // If the subpages are visible, the subpage is marked; the row only gets
  // strong text. Otherwise the row is marked, also when on a subpage.
  const rowMark = inTable && !panelOpen
  const st = tableStatus[t.status]

  const rename = (value: string) => {
    setRenaming(false)
    const clean = value.trim()
    if (!clean || clean === shownName) return
    setName(clean)
    startAction(async () => {
      const r = await renameTable(t.id, clean)
      if (!r.ok) {
        setName(null)
        fail(r.error)
      }
    })
  }

  return (
    <Collapsible open={panelOpen} onOpenChange={onOpenChange}>
      <div
        ref={setRow}
        className="stable-row"
        data-renaming={renaming ? "" : undefined}
      >
        {renaming ? (
          <form
            className="sitem srename"
            onSubmit={(e) => {
              e.preventDefault()
              const input = e.currentTarget.elements.namedItem("name")
              if (input instanceof HTMLInputElement) rename(input.value)
            }}
          >
            <span
              className="pico"
              style={{ "--c": shownColor } as React.CSSProperties}
            >
              <Ic icon={shownIcon} size={14} className="" />
            </span>
            <input
              name="name"
              className="srename-input"
              defaultValue={shownName}
              aria-label="New table name"
              maxLength={80}
              autoComplete="off"
              spellCheck={false}
              data-1p-ignore
              ref={(el) => {
                // The field opens from the menu or F2: focus and select the name.
                if (el && document.activeElement !== el) {
                  el.focus()
                  el.select()
                }
              }}
              onBlur={(e) => rename(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault()
                  setRenaming(false)
                }
              }}
            />
          </form>
        ) : (
          <Tip label={shownName} on={collapsed}>
            <Link
              href={href}
              className="sitem"
              aria-current={rowMark && pathname === href ? "page" : undefined}
              data-active={rowMark && pathname !== href ? "" : undefined}
              data-inside={inTable && panelOpen ? "" : undefined}
              aria-label={collapsed ? shownName : undefined}
              onClick={onNavigate}
              onKeyDown={(e) => {
                if (collapsed) return
                if (e.key === "ArrowRight" && !open) {
                  e.preventDefault()
                  onOpenChange(true)
                } else if (e.key === "ArrowLeft" && open) {
                  e.preventDefault()
                  onOpenChange(false)
                } else if (e.key === "F2") {
                  e.preventDefault()
                  setRenaming(true)
                }
              }}
            >
              <span
                className="pico"
                style={{ "--c": shownColor } as React.CSSProperties}
              >
                <Ic icon={shownIcon} size={14} className="" />
              </span>
              <span className="label" title={shownName}>
                {shownName}
              </span>
              {shownFav && (
                <span className="fav" aria-label="Favorite">
                  <Ic icon={StarIcon} size={11} className="" />
                </span>
              )}
            </Link>
          </Tip>
        )}
        {!renaming && (
          <span className="hov" data-busy={busy ? "" : undefined}>
            <span
              className="sdot"
              style={{ background: st.color }}
              title={st.label}
            />
            <Menu>
              <MenuTrigger
                className="ibtn xs"
                aria-label={`Options for ${shownName}`}
              >
                <Ic icon={MoreHorizontalIcon} size={14} className="" />
              </MenuTrigger>
              <MenuContent
                className="menu"
                align="start"
                side="right"
                sideOffset={6}
              >
                <MenuItem
                  className="menu-item"
                  value="open"
                  render={<Link href={href} onClick={onNavigate} />}
                >
                  Open
                </MenuItem>
                <MenuItem
                  className="menu-item"
                  value="fav"
                  onSelect={() => {
                    const next = !shownFav
                    setFav(next)
                    startAction(async () => {
                      const r = await setTableFavorite(t.id, next)
                      if (!r.ok) {
                        setFav(null)
                        fail(r.error)
                      }
                    })
                  }}
                >
                  {shownFav ? "Remove from favorites" : "Add to favorites"}
                </MenuItem>
                <MenuItem
                  className="menu-item"
                  value="rename"
                  onSelect={() => setRenaming(true)}
                >
                  Rename
                  <span className="hint">F2</span>
                </MenuItem>
                <MenuItem
                  className="menu-item"
                  value="icon"
                  onSelect={() => setPicking(true)}
                >
                  Change icon
                </MenuItem>
                <MenuItem
                  className="menu-item"
                  value="dup"
                  onSelect={() =>
                    startAction(async () => {
                      const r = await duplicateTable(t.id)
                      if (!r.ok) return fail(r.error)
                      router.push(`${BASE}/tabeller/${r.slug}`)
                      onNavigate()
                    })
                  }
                >
                  Duplicate
                </MenuItem>
                <MenuSeparator className="menu-sep" />
                <MenuItem
                  className="menu-item"
                  value="archive"
                  style={{ color: "var(--red)" }}
                  onSelect={() =>
                    startAction(async () => {
                      const r = await archiveTable(t.id, true)
                      if (!r.ok) return fail(r.error)
                      if (inTable) router.push(`${BASE}/tabeller`)
                      toast(`"${shownName}" archived`, {
                        // Longer than the default 5 s: there should be time to undo.
                        duration: 8000,
                        action: {
                          label: "Undo",
                          onAction: () => archiveTable(t.id, false),
                        },
                      })
                    })
                  }
                >
                  Archive table
                </MenuItem>
              </MenuContent>
            </Menu>
            <CollapsibleTrigger
              className="ibtn xs"
              aria-label={
                open
                  ? `Hide subpages for ${shownName}`
                  : `Show subpages for ${shownName}`
              }
            >
              <Ic icon={ArrowRight01Icon} size={13} className="chev" />
            </CollapsibleTrigger>
          </span>
        )}
      </div>
      <TableIconPicker
        slug={t.id}
        name={shownName}
        icon={look?.icon !== undefined ? look.icon : t.icon}
        color={shownColor}
        open={picking}
        onOpenChange={setPicking}
        anchor={row}
        onLook={(l) => setLook(l && { ...look, ...l })}
      />
      <CollapsiblePanel className="sub">
        {tableTabs.map((tab) => {
          const tabHref = `${href}${tab.path}`
          return (
            <Link
              key={tab.path}
              href={tabHref}
              className="sitem"
              aria-current={pathname === tabHref ? "page" : undefined}
              onClick={onNavigate}
            >
              <span className="label">{tab.label}</span>
            </Link>
          )
        })}
      </CollapsiblePanel>
    </Collapsible>
  )
}

/** Slug of the table the path is in, or null. */
function tableIn(pathname: string) {
  const prefix = `${BASE}/tabeller/`
  if (!pathname.startsWith(prefix)) return null
  return pathname.slice(prefix.length).split("/")[0] || null
}

/**
 * The TABLES group: favorites first, then in creation order. Above
 * SIDE_TABLES_MAX the rest hide behind "Show N more" (the open table always
 * shows). The last row links to the overview, which replaces the old
 * "Tables" item at the top. "+" opens a menu with the ways to a new table.
 */
function TablesGroup({
  collapsed,
  pathname,
  onNavigate,
}: {
  collapsed: boolean
  pathname: string
  onNavigate: () => void
}) {
  const { tables, openTables } = useShellWorkspace()
  const [showAll, setShowAll] = useState(false)
  const current = tableIn(pathname)
  const [open, setOpen] = useState(
    () => new Set(current ? [...openTables, current] : openTables)
  )
  // Entering a table opens it. It doesn't close when you leave.
  const [wasIn, setWasIn] = useState(current)
  if (current !== wasIn) {
    setWasIn(current)
    if (current && !open.has(current)) setOpen(new Set(open).add(current))
  }
  // Also saved when opened by entering a table. Only existing tables, so the
  // cookie doesn't grow with archived ones.
  useEffect(() => {
    const ids = tables.map((t) => t.id).filter((id) => open.has(id))
    document.cookie = `${OPEN_TABLES_COOKIE}=${ids.join(".")}; path=/; max-age=31536000; samesite=lax`
  }, [open, tables])

  const sorted = [
    ...tables.filter((t) => t.fav),
    ...tables.filter((t) => !t.fav),
  ]
  // "Show 1 more" isn't worth a row: then show all.
  const capped = sorted.length > SIDE_TABLES_MAX + 1 && !showAll
  const visible = capped
    ? sorted.filter((t, i) => i < SIDE_TABLES_MAX || t.id === current)
    : sorted
  const hidden = sorted.length - visible.length
  const canToggle = sorted.length > SIDE_TABLES_MAX + 1
  const moreLabel = showAll ? "Show less" : `Show ${hidden} more`
  return (
    <Group
      title="Tables"
      action={
        <Menu>
          <MenuTrigger className="ibtn xs" aria-label="New table">
            <Ic icon={Add01Icon} size={14} className="" />
          </MenuTrigger>
          <MenuContent
            className="menu"
            align="start"
            side="right"
            sideOffset={6}
            style={{ minWidth: 220 }}
          >
            <MenuGroup>
              <MenuGroupLabel className="menu-label">New table</MenuGroupLabel>
              <MenuItem
                className="menu-item"
                value="search"
                render={
                  <Link href={`${BASE}/selskaper`} onClick={onNavigate} />
                }
              >
                <Ic icon={Building03Icon} />
                From Company search
              </MenuItem>
              <MenuItem
                className="menu-item"
                value="agent"
                render={<Link href={`${BASE}/agent`} onClick={onNavigate} />}
              >
                <Ic icon={Task01Icon} />
                Describe it to Agent
              </MenuItem>
            </MenuGroup>
          </MenuContent>
        </Menu>
      }
    >
      {sorted.length === 0 && (
        <p className="sempty">No tables yet. Create one with +.</p>
      )}
      {visible.map((t) => (
        <TableItem
          key={t.id}
          t={t}
          open={open.has(t.id)}
          onOpenChange={(v) => {
            const next = new Set(open)
            if (v) next.add(t.id)
            else next.delete(t.id)
            setOpen(next)
          }}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      ))}
      {canToggle && (
        <Tip label={moreLabel} on={collapsed}>
          <button
            type="button"
            className="sitem smore"
            aria-label={collapsed ? moreLabel : undefined}
            onClick={() => setShowAll((v) => !v)}
          >
            <Ic icon={MoreHorizontalIcon} />
            <span className="label">{moreLabel}</span>
          </button>
        </Tip>
      )}
      <SideLink
        item={allTables}
        collapsed={collapsed}
        pathname={pathname}
        onNavigate={onNavigate}
      />
    </Group>
  )
}

function WorkspaceMenu() {
  const { name } = useShellWorkspace()
  return (
    <Menu>
      <MenuTrigger className="ws" aria-label="Switch workspace">
        <SignaltMark size={22} className="ws-logo" />
        <span
          className="ws-name label"
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </span>
        <Ic icon={UnfoldMoreIcon} size={13} className="i chev-d" />
      </MenuTrigger>
      <MenuContent
        className="menu"
        align="start"
        sideOffset={6}
        style={{ width: 260 }}
      >
        <MenuGroup>
          <MenuGroupLabel className="menu-label">Workspaces</MenuGroupLabel>
          <MenuItem className="menu-item" value="signalt">
            <SignaltMark size={22} className="ws-logo" />
            Signalt
            <span className="hint">Free</span>
            <Ic icon={Tick02Icon} size={14} />
          </MenuItem>
        </MenuGroup>
        <MenuSeparator className="menu-sep" />
        <MenuItem className="menu-item" value="new">
          <Ic icon={Add01Icon} />
          Create workspace
        </MenuItem>
        <MenuItem
          className="menu-item"
          value="settings"
          render={<Link href={`${BASE}/innstillinger`} />}
        >
          <Ic icon={Settings01Icon} />
          Workspace settings
        </MenuItem>
        <MenuItem className="menu-item" value="invite">
          <Ic icon={UserAdd01Icon} />
          Invite members
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

function UserMenu({
  user,
  collapsed,
}: {
  user: ShellUser
  collapsed: boolean
}) {
  const [signingOut, setSigningOut] = useState(false)
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  return (
    <Menu>
      <Tip label="Profile" on={collapsed}>
        <MenuTrigger
          className="sitem"
          style={{ height: 36 }}
          aria-label={collapsed ? "Profile" : undefined}
        >
          <span className="av">
            {initials(user.name)}
            <span className="presence" />
          </span>
          <span
            className="label"
            style={{ color: "var(--text)", fontWeight: 500 }}
          >
            {user.name}
          </span>
          <span className="ct">
            <Ic icon={UnfoldMoreIcon} size={13} className="" />
          </span>
        </MenuTrigger>
      </Tip>
      <MenuContent
        className="menu"
        side="top"
        align="start"
        sideOffset={6}
        style={{ width: 260 }}
      >
        <div className="menu-head">
          <span className="av lg">{initials(user.name)}</span>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 600 }}>
              {user.name}
            </span>
            <span
              style={{
                display: "block",
                color: "var(--text-3)",
                fontSize: 12,
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {user.email}
            </span>
          </span>
        </div>
        <MenuSeparator className="menu-sep" />
        <MenuItem className="menu-item" value="profile">
          <Ic icon={UserIcon} />
          Profile
        </MenuItem>
        <MenuItem
          className="menu-item"
          value="account"
          render={<Link href={`${BASE}/innstillinger`} />}
        >
          <Ic icon={Settings01Icon} />
          Account settings
        </MenuItem>
        <MenuSeparator className="menu-sep" />
        <MenuRadioGroup
          value={theme ?? "system"}
          onValueChange={(v) => setTheme(String(v))}
        >
          <MenuGroupLabel className="menu-label">Theme</MenuGroupLabel>
          <div className="theme-seg">
            <MenuRadioItem className="menu-item" value="light">
              <Ic icon={Sun03Icon} size={14} />
              Light
            </MenuRadioItem>
            <MenuRadioItem className="menu-item" value="dark">
              <Ic icon={Moon02Icon} size={14} />
              Dark
            </MenuRadioItem>
            <MenuRadioItem className="menu-item" value="system">
              <Ic icon={ComputerIcon} size={14} />
              System
            </MenuRadioItem>
          </div>
        </MenuRadioGroup>
        <MenuSeparator className="menu-sep" />
        <MenuItem className="menu-item" value="keys">
          <Ic icon={KeyboardIcon} />
          Shortcuts
          <span className="hint">?</span>
        </MenuItem>
        <MenuItem
          className="menu-item"
          value="signout"
          // The menu stays open with a spinner until the server has signed
          // out, so it doesn't look like nothing happened.
          closeOnSelect={false}
          aria-busy={signingOut}
          onSelect={async () => {
            if (signingOut) return
            setSigningOut(true)
            try {
              await signOut()
              router.push("/sign-in")
              router.refresh()
            } catch {
              setSigningOut(false)
            }
          }}
        >
          {signingOut ? <Spinner size={14} /> : <Ic icon={Logout01Icon} />}
          {signingOut ? "Signing out…" : "Sign out"}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export function Sidebar({
  user,
  collapsed,
  onToggle,
  onNavigate,
}: {
  user: ShellUser
  collapsed: boolean
  onToggle: () => void
  onNavigate: () => void
}) {
  const pathname = usePathname()
  const { signalNews } = useShellWorkspace()
  const link = (item: NavItem) => (
    <SideLink
      key={item.href}
      item={item}
      collapsed={collapsed}
      pathname={pathname}
      onNavigate={onNavigate}
    />
  )
  return (
    <nav className="side" aria-label="Main menu">
      <div className="side-top">
        <WorkspaceMenu />
        <Tooltip delay={400}>
          <TooltipTrigger
            className="ibtn collapse-btn"
            aria-label="Hide sidebar"
            onClick={onToggle}
          >
            <Ic icon={SidebarLeftIcon} size={15} className="" />
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6} className="tip">
            Hide sidebar <kbd style={{ opacity: 0.6, marginLeft: 4 }}>⌘B</kbd>
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="side-scroll">
        {collapsed && (
          <Tip label="Show sidebar (⌘B)" on>
            <button
              type="button"
              className="sitem"
              aria-label="Show sidebar"
              onClick={onToggle}
            >
              <Ic icon={SidebarLeftIcon} />
            </button>
          </Tip>
        )}
        {sideNav.map(link)}
        <Group title={findLeads.label}>{findLeads.items.map(link)}</Group>
        <Group title="Orchestration">
          {orchestration
            .map((item) =>
              item.href === `${BASE}/signaler` && signalNews > 0
                ? { ...item, count: signalNews }
                : item
            )
            .map(link)}
        </Group>
        <TablesGroup
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>
      <div className="side-bot">
        {sideBottom.map(link)}
        <UserMenu user={user} collapsed={collapsed} />
      </div>
    </nav>
  )
}
