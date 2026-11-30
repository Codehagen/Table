"use client"

import { Add01Icon, Menu01Icon, Search01Icon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type TransitionEvent,
} from "react"
import { flushSync } from "react-dom"

import type { AppNotification } from "@/lib/data/notifications"

import { BreadcrumbTailProvider, useBreadcrumbTailValue } from "./breadcrumbs"
import { CommandPalette, type CommandPaletteHandle } from "./command-palette"
import { CreditsProvider, CreditsRing } from "./credits"
import { BASE, segmentNames } from "./nav"
import { Notifications } from "./notifications"
import { SessionKeeper } from "./session-keeper"
import { Ic, Sidebar, type ShellUser } from "./sidebar"
import { AppToasts } from "./toasts"
import {
  useShellWorkspace,
  WorkspaceProvider,
  type ShellWorkspace,
} from "./workspace-context"

export const SIDEBAR_COOKIE = "signalt_sidebar"

function isTyping(t: EventTarget | null) {
  return (
    t instanceof HTMLElement &&
    (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
  )
}

/** "⌘K" on Mac and iOS, "Ctrl K" elsewhere. The server assumes Mac. */
const noSubscribe = () => () => {}
function useModKey() {
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => true
  )
  return mac ? "⌘" : "Ctrl "
}

function Crumbs() {
  const pathname = usePathname()
  const { tables, archived } = useShellWorkspace()
  const segs = pathname.replace(BASE, "").split("/").filter(Boolean)
  const items: { label: string; href: string }[] = segs.map((s, i) => ({
    label:
      tables.find((t) => t.id === s)?.name ??
      archived.find((t) => t.id === s)?.name ??
      segmentNames[s] ??
      decodeURIComponent(s),
    href: `${BASE}/${segs.slice(0, i + 1).join("/")}`,
  }))
  if (items.length === 0) items.push({ label: "Home", href: BASE })
  const tail = useBreadcrumbTailValue()
  if (tail) items.push({ label: tail, href: `${pathname}#` })
  return (
    <nav className="crumbs" aria-label="Breadcrumbs">
      {items.map((c, i) => (
        <span key={c.href} style={{ display: "contents" }}>
          {i > 0 && <span aria-hidden>/</span>}
          {i === items.length - 1 ? (
            <span
              className="cur"
              aria-current="page"
              title={c.label}
              style={{
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {c.label}
            </span>
          ) : (
            <Link href={c.href} style={{ whiteSpace: "nowrap" }}>
              {c.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  )
}

export function AppShell({
  user,
  defaultCollapsed,
  credits,
  quota,
  workspace,
  notifications,
  children,
}: {
  /** Workspace name and tables from the database. */
  workspace: ShellWorkspace
  user: ShellUser
  defaultCollapsed: boolean
  /** Balance from the database on load. */
  credits: number
  /** Everything granted or bought, what the ring measures against. 0 means the plan quota. */
  quota?: number
  /** Bell notifications on load (lib/data/notifications.ts). */
  notifications: AppNotification[]
  children: ReactNode
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [mnav, setMnav] = useState(false)

  const shell = useRef<HTMLDivElement>(null)
  // Fallback if transitionend never fires (background tab, a reversed motion).
  const fallback = useRef<number | undefined>(undefined)

  const save = (c: boolean) => {
    document.cookie = `${SIDEBAR_COOKIE}=${c ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`
  }

  /** Motion done: real column width in the same frame the transform is released. */
  const finish = useCallback(() => {
    const el = shell.current
    const anim = el?.dataset.sideAnim
    if (!el || (anim !== "closing" && anim !== "opening")) return
    if (anim === "closing") flushSync(() => setCollapsed(true))
    delete el.dataset.sideAnim
  }, [])

  /*
   * In and out with transform only (see "sliding sidebar" in shell.css): while
   * moving, the grid sits in the narrow column, the sidebar lies at full width
   * under the main surface, and the main surface slides with translateX.
   * Nothing in the table is recomputed per frame. When done, it switches to the
   * real column width in the same frame. A new press midway reverses the motion.
   */
  const toggle = useCallback(() => {
    window.clearTimeout(fallback.current)
    const el = shell.current
    const anim = el?.dataset.sideAnim
    const closing = anim
      ? anim === "opening"
      : !el?.hasAttribute("data-collapsed")
    const reduce =
      !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    save(closing)
    if (reduce) {
      setCollapsed(closing)
      return
    }
    if (closing) {
      if (!anim) {
        // From open: narrow column and the main surface moved back where it was.
        el.dataset.sideAnim = "from-open"
        void el.offsetWidth
      }
      el.dataset.sideAnim = "closing"
      fallback.current = window.setTimeout(finish, 400)
    } else {
      el.dataset.sideAnim = "opening"
      // Open menu under the main surface right away, so it is revealed as it slides.
      if (!anim) flushSync(() => setCollapsed(false))
      fallback.current = window.setTimeout(finish, 400)
    }
  }, [finish])

  const settle = (e: TransitionEvent) => {
    if (e.target === e.currentTarget && e.propertyName === "transform") finish()
  }

  /** Sidebar in and out; on mobile the drawer. What ⌘B and the palette do. */
  const toggleSide = useCallback(() => {
    if (window.matchMedia("(max-width: 900px)").matches) setMnav((o) => !o)
    else toggle()
  }, [toggle])

  // ⌘B / Ctrl+B like shadcn's sidebar: also works from a field (the app has
  // no rich text where B means bold). On mobile it opens and closes the menu.
  // `[` still works, but only outside fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const modB =
        e.key.toLowerCase() === "b" &&
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey
      const bracket =
        e.key === "[" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTyping(e.target)
      if (!modB && !bracket) return
      e.preventDefault()
      toggleSide()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggleSide])

  const palette = useRef<CommandPaletteHandle>(null)
  const modKey = useModKey()

  return (
    <WorkspaceProvider value={workspace}>
      <SessionKeeper />
      <CreditsProvider initial={credits} quota={quota || undefined}>
        <BreadcrumbTailProvider>
          <div
            ref={shell}
            className="app-shell"
            data-collapsed={collapsed ? "" : undefined}
            data-mnav={mnav ? "" : undefined}
          >
            <Sidebar
              user={user}
              collapsed={collapsed}
              onToggle={toggle}
              onNavigate={() => setMnav(false)}
            />
            <button
              type="button"
              className="side-scrim"
              aria-label="Close menu"
              onClick={() => setMnav(false)}
            />
            <main className="main" onTransitionEnd={settle}>
              <header className="topbar">
                <button
                  type="button"
                  className="ibtn mnav-btn"
                  aria-label="Open menu"
                  onClick={() => setMnav(true)}
                >
                  <Ic icon={Menu01Icon} size={17} className="" />
                </button>
                <Crumbs />
                <button
                  type="button"
                  className="topsearch"
                  aria-label="Search and commands"
                  aria-keyshortcuts="Meta+K Control+K"
                  // detail 0: pressed with Enter/Space, not the pointer.
                  onClick={(e) => palette.current?.open(e.detail === 0)}
                >
                  <Ic icon={Search01Icon} size={14} className="" />
                  Search or jump to…
                  <kbd>{modKey}K</kbd>
                </button>
                <CreditsRing />
                <Notifications initial={notifications} />
                <button
                  type="button"
                  className="credits"
                  style={{
                    borderRadius: 6,
                    color: "var(--text)",
                    fontWeight: 500,
                    padding: "0 10px 0 8px",
                  }}
                >
                  <Ic icon={Add01Icon} size={14} className="" />
                  New
                </button>
              </header>
              <div className="content" id="innhold" tabIndex={-1}>
                {children}
              </div>
            </main>
            <CommandPalette
              ref={palette}
              collapsed={collapsed}
              onToggleSidebar={toggleSide}
            />
            <AppToasts />
          </div>
        </BreadcrumbTailProvider>
      </CreditsProvider>
    </WorkspaceProvider>
  )
}
