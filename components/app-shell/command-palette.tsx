"use client"

/*
 * The command palette (⌘K / Ctrl+K), like Linear's: jump to a table, a
 * subpage or a menu item, or run an action. Built on `Command` and `Dialog`
 * from UI SDK. Mounted once in the shell:
 *
 *   const palette = useRef<CommandPaletteHandle>(null)
 *   <CommandPalette ref={palette} collapsed={collapsed} onToggleSidebar={…} />
 *   <button onClick={() => palette.current?.open()}>Search or jump to…</button>
 *
 * The table actions are the same as "…" in the sidebar (lib/data/table-actions.ts),
 * with the same toast and "Undo".
 */

import {
  Add01Icon,
  Archive02Icon,
  ArchiveArrowUpIcon,
  Clock01Icon,
  Copy01Icon,
  Download04Icon,
  Edit02Icon,
  Moon02Icon,
  Notification01Icon,
  Search01Icon,
  SidebarLeftIcon,
  StarIcon,
  StarOffIcon,
  Sun03Icon,
  Task01Icon,
} from "@hugeicons/core-free-icons"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@ui-sdk/react/command"
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog"
import { useTheme } from "next-themes"
import { usePathname, useRouter } from "next/navigation"
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react"

import {
  archiveTable,
  duplicateTable,
  renameTable,
  setTableFavorite,
} from "@/lib/data/table-actions"
import { prefersTouch, quietInput } from "@/lib/hooks/touch"

import "./command-palette.css"
import {
  allTables,
  BASE,
  findLeads,
  orchestration,
  sideBottom,
  sideNav,
  type Icon,
  type NavItem,
} from "./nav"
import { Ic } from "./sidebar"
import { tableIcon } from "./table-icons"
import { toast } from "./toasts"
import { useShellWorkspace } from "./workspace-context"

export type CommandPaletteHandle = {
  /** `instant` when opened with the keyboard: no animation. */
  open: (instant?: boolean) => void
}

/*
 * UI SDK search folds characters by the user's locale, so Norwegian letters
 * (ae, o-slash, a-ring) stand on their own. Someone typing "tromso" should
 * still find "Tromsø": each label also gets a plain-ASCII variant as keyword.
 */
function asciiVariants(text: string) {
  const lower = text.toLowerCase()
  const a = lower.replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
  const b = lower.replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa")
  return [...new Set([a, b])].filter((v) => v !== lower)
}

const fail = (error: string) => {
  toast(error)
}

/** Runs an action in the background (the palette is already closed). */
function later(task: () => Promise<unknown>) {
  task().catch(() => fail("Something went wrong. Try again."))
}

/** Slug of the table the path is in, or null. */
function tableIn(pathname: string) {
  const prefix = `${BASE}/tabeller/`
  if (!pathname.startsWith(prefix)) return null
  return pathname.slice(prefix.length).split("/")[0] || null
}

type Entry = {
  value: string
  label: string
  icon: Icon
  /** Icon color (the table's color). */
  color?: string
  /** Favorite: small star after the name, like in the sidebar. */
  fav?: boolean
  /** Gray text before the label, like "Table name ›". */
  prefix?: string
  /** Gray text after the label, like the item's group. */
  hint?: string
  /** Shortcut shown on the right, like "mod+b". Display only. */
  shortcut?: string
  keywords?: string[]
  /** The page the action goes to, so it can be prefetched. */
  href?: string
  /** `instant`: run with the keyboard, so the palette closes without animation. */
  run: (instant: boolean) => void
  danger?: boolean
}

export function CommandPalette({
  ref,
  collapsed,
  onToggleSidebar,
}: {
  ref?: Ref<CommandPaletteHandle>
  /** Whether the sidebar is collapsed, for the action's label. */
  collapsed: boolean
  /** Same as ⌘B. */
  onToggleSidebar: () => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { tables, archived } = useShellWorkspace()
  const { resolvedTheme, setTheme } = useTheme()

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  // "Rename" swaps the palette content: the field becomes the name.
  const [mode, setMode] = useState<"root" | "rename">("root")
  const input = useRef<HTMLInputElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  // Opened or closed with the keyboard (⌘K, Enter, Esc): no animation, like
  // the rest of the app (docs/design/bevegelse.md). With the pointer: short in and out.
  const [instant, setInstant] = useState(false)

  const show = (instantly = false) => {
    const el = document.activeElement
    returnTo.current =
      el instanceof HTMLElement && el !== document.body ? el : null
    setQuery("")
    setMode("root")
    setInstant(instantly)
    setOpen(true)
  }
  const close = (instantly = false) => {
    setInstant(instantly)
    setOpen(false)
  }

  useImperativeHandle(ref, () => ({ open: show }))

  // ⌘K / Ctrl+K opens and closes from anywhere, also from a field. No other
  // part of the app uses ⌘K; the workbook uses bare j/k, and that listener
  // skips fields and presses with ⌘/Ctrl. This listener is in the capture
  // phase, so the palette wins over everything below.
  const onHotkey = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.key.toLowerCase() !== "k" ||
      !(e.metaKey || e.ctrlKey) ||
      e.altKey ||
      e.shiftKey
    )
      return
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat) return
    if (open) close(true)
    else show(true)
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => onHotkey(e)
    window.addEventListener("keydown", onKey, { capture: true })
    return () => window.removeEventListener("keydown", onKey, { capture: true })
  }, [])

  const slug = tableIn(pathname)
  const active = slug ? tables.find((t) => t.id === slug) : undefined
  // An archived table opened from a link: same actions, but "Restore".
  const shelved =
    slug && !active ? archived.find((t) => t.id === slug) : undefined
  const current = active ?? shelved

  // Select the name when "Rename" opens, so typing replaces it.
  useEffect(() => {
    if (mode === "rename") input.current?.select()
  }, [mode])

  const go = (href: string, instantly: boolean) => {
    close(instantly)
    router.push(href)
  }

  /* ── Tables ── */
  const sorted = [
    ...tables.filter((t) => t.fav),
    ...tables.filter((t) => !t.fav),
  ]
  const tableEntries: Entry[] = sorted.map((t) => ({
    value: `t:${t.id}`,
    label: t.name,
    icon: tableIcon(t.icon),
    color: t.color,
    fav: t.fav,
    keywords: asciiVariants(t.name),
    href: `${BASE}/tabeller/${t.id}`,
    run: (k) => go(`${BASE}/tabeller/${t.id}`, k),
  }))
  // Subpages only show when searching, so the list doesn't triple in length.
  const subEntries: Entry[] = query.trim()
    ? sorted.flatMap((t) =>
        [
          { path: "/kjoringer", label: "Runs", icon: Clock01Icon },
          { path: "?eksport", label: "Export", icon: Download04Icon },
        ].map((s) => {
          const label = `${t.name} ${s.label}`
          return {
            value: `t:${t.id}:${s.path}`,
            label,
            prefix: t.name,
            icon: s.icon,
            keywords: [`${s.label} ${t.name}`, ...asciiVariants(label)],
            href: `${BASE}/tabeller/${t.id}${s.path}`,
            run: (k) => go(`${BASE}/tabeller/${t.id}${s.path}`, k),
          }
        })
      )
    : []

  /* ── Go to ── */
  const nav = (items: NavItem[], hint?: string): Entry[] =>
    items.map((n) => ({
      value: `g:${n.href}`,
      label: n.label,
      icon: n.icon,
      hint,
      keywords: [
        ...asciiVariants(n.label),
        ...(hint ? [`${hint} ${n.label}`, ...asciiVariants(hint)] : []),
      ],
      href: n.href,
      run: (k) => go(n.href, k),
    }))
  const goEntries: Entry[] = [
    ...nav(sideNav),
    ...nav(findLeads.items, findLeads.label),
    ...nav(orchestration),
    ...nav([allTables]),
    ...nav([
      { href: `${BASE}/varsler`, label: "Notifications", icon: Notification01Icon },
    ]),
    ...nav(sideBottom),
  ]

  /* ── Actions ── */
  const tableActions: Entry[] = current
    ? [
        {
          value: "a:rename",
          label: "Rename",
          // Only on the first: the rest apply to the same table.
          hint: current.name,
          icon: Edit02Icon,
          keywords: ["change name", "rename"],
          run: () => {
            setMode("rename")
            setQuery(current.name)
          },
        },
        {
          value: "a:fav",
          label: current.fav ? "Remove from favorites" : "Add to favorites",
          icon: current.fav ? StarOffIcon : StarIcon,
          keywords: ["favorite", "star"],
          run: (k) => {
            close(k)
            const { id, fav } = current
            later(async () => {
              const r = await setTableFavorite(id, !fav)
              if (!r.ok) fail(r.error)
            })
          },
        },
        {
          value: "a:dup",
          label: "Duplicate table",
          icon: Copy01Icon,
          keywords: ["copy", "clone"],
          run: (k) => {
            close(k)
            const { id } = current
            later(async () => {
              const r = await duplicateTable(id)
              if (!r.ok) return fail(r.error)
              router.push(`${BASE}/tabeller/${r.slug}`)
            })
          },
        },
        shelved
          ? {
              value: "a:unarchive",
              label: "Restore table",
              icon: ArchiveArrowUpIcon,
              keywords: ["archive", "restore", "unarchive"],
              run: (k: boolean) => {
                close(k)
                const { id, name } = current
                later(async () => {
                  const r = await archiveTable(id, false)
                  if (!r.ok) return fail(r.error)
                  toast(`"${name}" restored`)
                })
              },
            }
          : {
              value: "a:archive",
              label: "Archive table",
              icon: Archive02Icon,
              danger: true,
              keywords: ["delete", "remove"],
              run: (k) => {
                close(k)
                const { id, name } = current
                later(async () => {
                  const r = await archiveTable(id, true)
                  if (!r.ok) return fail(r.error)
                  router.push(`${BASE}/tabeller`)
                  toast(`"${name}" archived`, {
                    // Longer than the default 5 s: there should be time to undo.
                    duration: 8000,
                    action: {
                      label: "Undo",
                      onAction: () => archiveTable(id, false),
                    },
                  })
                })
              },
            },
      ]
    : []
  const dark = resolvedTheme === "dark"
  const actionEntries: Entry[] = [
    ...tableActions,
    {
      value: "a:new-search",
      label: "New table from Company search",
      icon: Add01Icon,
      keywords: ["create table", "company search"],
      href: `${BASE}/selskaper`,
      run: (k) => go(`${BASE}/selskaper`, k),
    },
    {
      value: "a:new-agent",
      label: "New table with Agent",
      icon: Task01Icon,
      keywords: ["create table", "describe"],
      href: `${BASE}/agent`,
      run: (k) => go(`${BASE}/agent`, k),
    },
    {
      value: "a:side",
      label: collapsed ? "Show sidebar" : "Collapse sidebar",
      icon: SidebarLeftIcon,
      shortcut: "mod+b",
      keywords: ["sidebar", "hide", "collapse", "menu"],
      run: (k) => {
        close(k)
        onToggleSidebar()
      },
    },
    {
      value: "a:theme",
      label: dark ? "Switch to light theme" : "Switch to dark theme",
      icon: dark ? Sun03Icon : Moon02Icon,
      shortcut: "d",
      keywords: ["theme", "dark mode", "light mode", "dark"],
      run: (k) => {
        close(k)
        setTheme(dark ? "light" : "dark")
      },
    },
  ]

  const tablesGroup = {
    label: "Tables",
    entries: [...tableEntries, ...subEntries],
  }
  const goGroup = { label: "Go to", entries: goEntries }
  const actionGroup = { label: "Actions", entries: actionEntries }
  // Inside a table, actions on it are the most likely choice.
  const groups: { label: string; entries: Entry[] }[] = current
    ? [actionGroup, tablesGroup, goGroup]
    : [tablesGroup, goGroup, actionGroup]
  // The highlighted page is prefetched, so Enter switches page without waiting.
  // Next caches the fetch, so arrowing back and forth costs nothing extra.
  const prefetch = (value: string | null) => {
    if (!value) return
    for (const g of groups) {
      const href = g.entries.find((e) => e.value === value)?.href
      if (href) return router.prefetch(href)
    }
  }

  /* ── New name ── */
  const newName = query.trim()
  const canSave =
    !!current && !!newName && newName !== current.name && newName.length <= 80
  const saveName = (instantly: boolean) => {
    if (!current || !canSave) return
    close(instantly)
    const { id } = current
    later(async () => {
      const r = await renameTable(id, newName)
      if (!r.ok) fail(r.error)
    })
  }
  const back = () => {
    setMode("root")
    setQuery("")
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        // Esc in "Rename" goes back, not out.
        if (!next && details.reason === "escape-key" && mode === "rename") {
          details.cancel()
          back()
          return
        }
        setInstant(details.reason === "escape-key")
        setOpen(next)
      }}
    >
      <DialogBackdrop
        className="pal-backdrop"
        data-instant={instant ? "" : undefined}
      />
      <DialogContent
        className="pal"
        data-instant={instant ? "" : undefined}
        initialFocus={() => (prefersTouch() ? null : input.current)}
        finalFocus={() =>
          returnTo.current?.isConnected
            ? returnTo.current
            : document.getElementById("innhold")
        }
      >
        <DialogTitle className="pal-sr">Search and commands</DialogTitle>
        <Command
          className="pal-cmd"
          query={query}
          onQueryChange={(q) => setQuery(q)}
          onValueChange={prefetch}
          loop
        >
          {mode === "rename" && current && (
            <div className="pal-crumb">
              <span
                className="pico"
                style={{ "--c": current.color } as CSSProperties}
              >
                <Ic icon={tableIcon(current.icon)} size={13} className="" />
              </span>
              <span className="pal-crumb-name">{current.name}</span>
              <span aria-hidden>›</span>
              <span>Rename</span>
            </div>
          )}
          <div className="pal-field">
            <Ic icon={Search01Icon} size={16} className="pal-field-icon" />
            <CommandInput
              ref={input}
              className="pal-input"
              aria-label={
                mode === "rename"
                  ? "New table name"
                  : "Search or jump to"
              }
              placeholder={
                mode === "rename"
                  ? "New table name"
                  : "Search tables, pages and actions…"
              }
              maxLength={mode === "rename" ? 80 : undefined}
              {...quietInput}
              onKeyDown={(e) => {
                // Esc closes right away, even with text in the field. In
                // "Rename", Esc and Backspace in an empty field go back.
                if (e.key === "Escape") {
                  e.preventDefault()
                  e.stopPropagation()
                  if (mode === "rename") back()
                  else close(true)
                } else if (
                  mode === "rename" &&
                  e.key === "Backspace" &&
                  !e.currentTarget.value
                ) {
                  e.preventDefault()
                  back()
                }
              }}
            />
          </div>
          <CommandList className="pal-list">
            {mode === "rename" ? (
              <CommandGroup className="pal-group">
                <CommandItem
                  className="pal-item"
                  value="rename-save"
                  // The label is always the field's text, so search never hides it.
                  label={query || current?.name || " "}
                  disabled={!canSave}
                  onSelect={(ev) => saveName(!(ev instanceof MouseEvent))}
                >
                  <Ic icon={Edit02Icon} size={15} className="pal-icon" />
                  <span className="pal-label">
                    {canSave
                      ? `Save "${newName}"`
                      : newName && newName === current?.name
                        ? "Name is unchanged"
                        : "Type a new name"}
                  </span>
                </CommandItem>
              </CommandGroup>
            ) : (
              groups.map((g) => (
                <CommandGroup key={g.label} className="pal-group">
                  <CommandGroupLabel className="pal-group-label">
                    {g.label}
                  </CommandGroupLabel>
                  {g.entries.map((e) => (
                    <PaletteItem key={e.value} entry={e} />
                  ))}
                </CommandGroup>
              ))
            )}
          </CommandList>
          <CommandEmpty className="pal-empty">
            No results for “{query.trim()}”
            <div className="pal-empty-hint">
              Search for a table, a page or an action.
            </div>
          </CommandEmpty>
        </Command>
        <footer className="pal-foot" aria-hidden>
          <Hint keys={["↑", "↓"]}>navigate</Hint>
          <Hint keys={["↵"]}>{mode === "rename" ? "save" : "open"}</Hint>
          <Hint keys={["esc"]}>{mode === "rename" ? "back" : "close"}</Hint>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

function PaletteItem({ entry: e }: { entry: Entry }) {
  return (
    <CommandItem
      className="pal-item"
      value={e.value}
      label={e.label}
      keywords={e.keywords}
      data-danger={e.danger ? "" : undefined}
      // Enter gives a key event, a click a pointer event.
      onSelect={(ev) => e.run(!(ev instanceof MouseEvent))}
    >
      <span
        className={e.color ? "pico pal-icon" : "pal-icon"}
        style={e.color ? ({ "--c": e.color } as CSSProperties) : undefined}
      >
        <Ic icon={e.icon} size={15} className="" />
      </span>
      <span className="pal-label">
        {e.prefix && (
          <>
            <span className="pal-prefix">{e.prefix}</span>
            <span className="pal-prefix" aria-hidden>
              {" › "}
            </span>
          </>
        )}
        {e.prefix ? e.label.slice(e.prefix.length + 1) : e.label}
      </span>
      {e.fav && (
        <span className="pal-fav" aria-label="Favorite">
          <Ic icon={StarIcon} size={11} className="" />
        </span>
      )}
      {e.hint && <span className="pal-hint">{e.hint}</span>}
      {e.shortcut && (
        <CommandShortcut className="pal-kbd" shortcut={e.shortcut} />
      )}
    </CommandItem>
  )
}

function Hint({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <span className="pal-foot-hint">
      {keys.map((k) => (
        <kbd key={k} className="pal-kbd">
          {k}
        </kbd>
      ))}
      {children}
    </span>
  )
}
