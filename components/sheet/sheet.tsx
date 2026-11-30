"use client"

/*
 * Sheet: side panel that slides in from the right inside its own container (no portal).
 *
 *   <Sheet open onOpenChange={setOpen}>
 *     <SheetHeader>
 *       <CompanyLogo … /> <SheetTitle>Equinor ASA</SheetTitle>
 *     </SheetHeader>
 *     <SheetTabs defaultValue="oversikt">
 *       <SheetTab value="oversikt" icon={…}>Overview</SheetTab>
 *       <SheetTabPanel value="oversikt">…</SheetTabPanel>
 *     </SheetTabs>
 *     <SheetFooter>…</SheetFooter>
 *   </Sheet>
 *
 * The sheet is always mounted. The transition is an interruptible transform
 * (240 ms in, 180 ms out). Esc closes, and focus returns to where it was before
 * the sheet opened.
 */

import {
  ArrowDown01Icon,
  ArrowExpand01Icon,
  ArrowRight01Icon,
  ArrowShrink02Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu"
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react"

import { useControllableState } from "@/lib/hooks/use-controllable-state"

import "./sheet.css"

type IconT = typeof Cancel01Icon

function Icon({ icon, size = 14 }: { icon: IconT; size?: number }) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.7}
      aria-hidden="true"
    />
  )
}

/* ───────────── context ───────────── */

type SheetCtx = {
  open: boolean
  setOpen: (v: boolean) => void
  expanded: boolean
  setExpanded: (v: boolean) => void
  titleId: string
}

const SheetContext = createContext<SheetCtx | null>(null)

function useSheet() {
  const ctx = use(SheetContext)
  if (!ctx) throw new Error("Sheet parts must be inside <Sheet>")
  return ctx
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  !!t.closest(
    // Open popups (menu, popover, combobox) own their own Escape. ScrollArea
    // also has data-slot "…-content", but is just the panel's content.
    'input, textarea, select, [contenteditable="true"], [data-slot$="-content"]:not([data-slot^="scroll-area"])'
  )

/* ───────────── root ───────────── */

export type SheetProps = Omit<ComponentProps<"aside">, "onChange"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
}

export function Sheet({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  className,
  children,
  ref,
  ...props
}: SheetProps) {
  const [open, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  })
  const [expanded, setExpanded] = useControllableState({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  })
  const titleId = useId()
  const innerRef = useRef<HTMLElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const setOpenRef = useRef(setOpen)
  useEffect(() => {
    setOpenRef.current = setOpen
  })

  // Opening: remember where focus was, move it into the sheet. Closing: give it back.
  useEffect(() => {
    if (open) {
      const active = document.activeElement
      if (active instanceof HTMLElement && !innerRef.current?.contains(active))
        returnTo.current = active
      innerRef.current?.focus({ preventScroll: true })
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape" || e.defaultPrevented || isTyping(e.target))
          return
        setOpenRef.current(false)
      }
      document.addEventListener("keydown", onKey)
      return () => document.removeEventListener("keydown", onKey)
    }
    const el = returnTo.current
    returnTo.current = null
    if (el?.isConnected && innerRef.current?.contains(document.activeElement))
      el.focus({ preventScroll: true })
  }, [open])

  return (
    <SheetContext value={{ open, setOpen, expanded, setExpanded, titleId }}>
      <aside
        ref={(el) => {
          innerRef.current = el
          if (typeof ref === "function") ref(el)
          else if (ref) ref.current = el
        }}
        tabIndex={-1}
        aria-labelledby={titleId}
        inert={!open}
        data-open={open ? "" : undefined}
        data-expanded={expanded ? "" : undefined}
        className={["sheet", className].filter(Boolean).join(" ")}
        {...props}
      >
        {children}
      </aside>
    </SheetContext>
  )
}

/* ───────────── header ───────────── */

function IconButton({
  label,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <Tooltip delay={400}>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="sheet-ibtn"
            aria-label={label}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent className="sheet-tip" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function SheetHeader({
  showExpand = true,
  className,
  children,
  ...props
}: ComponentProps<"header"> & { showExpand?: boolean }) {
  const { expanded, setExpanded, setOpen } = useSheet()
  return (
    <header
      className={["sheet-head", className].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
      <span className="sheet-head-actions">
        {showExpand && (
          <IconButton
            label={expanded ? "Narrower sheet" : "Wider sheet"}
            aria-pressed={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon
              icon={expanded ? ArrowShrink02Icon : ArrowExpand01Icon}
              size={13}
            />
          </IconButton>
        )}
        <IconButton label="Close (Esc)" onClick={() => setOpen(false)}>
          <Icon icon={Cancel01Icon} size={13} />
        </IconButton>
      </span>
    </header>
  )
}

export function SheetTitle({
  className,
  children,
  ...props
}: ComponentProps<"h2">) {
  const { titleId } = useSheet()
  return (
    <h2
      id={titleId}
      className={["sheet-title", className].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </h2>
  )
}

/* ───────────── body and footer ───────────── */

export function SheetBody({
  className,
  children,
  ...props
}: ComponentProps<"div">) {
  return (
    <ScrollArea
      className={["sheet-body", className].filter(Boolean).join(" ")}
      {...props}
    >
      <ScrollAreaViewport className="sheet-viewport">
        <ScrollAreaContent>{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical" className="sheet-scrollbar">
        <ScrollAreaThumb className="sheet-thumb" />
      </ScrollAreaScrollbar>
    </ScrollArea>
  )
}

export function SheetFooter({ className, ...props }: ComponentProps<"footer">) {
  return (
    <footer
      className={["sheet-foot", className].filter(Boolean).join(" ")}
      {...props}
    />
  )
}

/* ───────────── tabs ───────────── */

export type SheetTabProps = Omit<
  ComponentProps<typeof TabsTab>,
  "value" | "children"
> & {
  value: string
  icon?: IconT
  children?: ReactNode
}

/** One tab. Placed directly in <SheetTabs>; order here is the order in the bar. */
export function SheetTab({
  value,
  icon,
  children,
  className,
  ...props
}: SheetTabProps) {
  return (
    <TabsTab
      value={value}
      className={["sheet-tab", className].filter(Boolean).join(" ")}
      {...props}
    >
      {icon && <Icon icon={icon} />}
      {children}
    </TabsTab>
  )
}

export function SheetTabPanel({
  value,
  className,
  ...props
}: Omit<ComponentProps<typeof TabsPanel>, "value"> & { value: string }) {
  return (
    <TabsPanel
      value={value}
      className={["sheet-panel", className].filter(Boolean).join(" ")}
      {...props}
    />
  )
}

const IND_BASE = 100

/**
 * Tab bar + panels. Tabs beyond `maxVisible` go into "+N More"; a tab selected
 * from there takes the last visible slot. The underline moves with transform.
 */
export function SheetTabs({
  value: valueProp,
  defaultValue,
  onValueChange,
  maxVisible = 4,
  className,
  children,
}: {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  maxVisible?: number
  className?: string
  children: ReactNode
}) {
  // Fragments are flattened, so tabs can be passed in grouped.
  const flat = (nodes: ReactNode): ReactElement[] =>
    Children.toArray(nodes)
      .filter(isValidElement)
      .flatMap((c) =>
        c.type === Fragment
          ? flat((c.props as { children?: ReactNode }).children)
          : [c]
      )
  const all = flat(children)
  const tabs = all.filter(
    (c): c is ReactElement<SheetTabProps> => c.type === SheetTab
  )
  const rest = all.filter((c) => c.type !== SheetTab)
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue: defaultValue ?? tabs[0]?.props.value ?? "",
    onChange: onValueChange,
  })
  const [slot, setSlot] = useState<string | null>(null)

  const head = tabs.slice(0, maxVisible - 1)
  const slotValue = !head.some((t) => t.props.value === value) ? value : slot
  const last =
    tabs.find((t) => t.props.value === slotValue) ?? tabs[maxVisible - 1]
  const inline = last ? [...head, last] : head
  const overflow = tabs.filter((t) => !inline.includes(t))

  const listRef = useRef<HTMLDivElement>(null)
  const indRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const wrap = listRef.current
    const ind = indRef.current
    if (!wrap || !ind) return
    const place = () => {
      const sel = wrap.querySelector<HTMLElement>(
        '[data-slot="tabs-tab"][data-selected]'
      )
      if (!sel) {
        ind.style.opacity = "0"
        return
      }
      const w = wrap.getBoundingClientRect()
      const r = sel.getBoundingClientRect()
      ind.style.opacity = "1"
      ind.style.transform = `translateX(${r.left - w.left}px) scaleX(${r.width / IND_BASE})`
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [value, slotValue, tabs.length])

  return (
    <Tabs
      value={value}
      onValueChange={(v) => setValue(String(v))}
      className={["sheet-tabs", className].filter(Boolean).join(" ")}
    >
      <div ref={listRef} className="sheet-tabbar">
        <TabsList aria-label="Content" className="sheet-tablist">
          {inline}
          {overflow.length > 0 && (
            <Menu
              onAction={(v) => {
                setSlot(v)
                setValue(v)
              }}
            >
              <MenuTrigger className="sheet-tab sheet-more">
                +{overflow.length} More
                <Icon icon={ArrowDown01Icon} size={12} />
              </MenuTrigger>
              <MenuContent className="sheet-menu" align="start" sideOffset={4}>
                {overflow.map((t) => (
                  <MenuItem
                    key={t.props.value}
                    value={t.props.value}
                    className="sheet-menu-item"
                  >
                    {t.props.icon && <Icon icon={t.props.icon} />}
                    {t.props.children}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          )}
        </TabsList>
        <span ref={indRef} className="sheet-tab-ind" aria-hidden="true" />
      </div>
      <SheetBody>{rest}</SheetBody>
    </Tabs>
  )
}

/* ───────────── sections and fields ───────────── */

export function SheetSection({
  title,
  collapsible = false,
  defaultOpen = true,
  action,
  className,
  children,
}: {
  title: ReactNode
  collapsible?: boolean
  defaultOpen?: boolean
  /** Buttons on the right of the section title. */
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  const cls = ["sheet-section", className].filter(Boolean).join(" ")
  if (!collapsible)
    return (
      <section className={cls}>
        <div className="sheet-section-head">
          <h3>{title}</h3>
          {action && <span className="sheet-section-action">{action}</span>}
        </div>
        {children}
      </section>
    )
  return (
    <Collapsible defaultOpen={defaultOpen} className={cls}>
      <CollapsibleTrigger className="sheet-group">
        {title}
        <span className="sheet-chev">
          <Icon icon={ArrowRight01Icon} size={13} />
        </span>
      </CollapsibleTrigger>
      <CollapsiblePanel className="sheet-cpanel">
        <div className="sheet-cpanel-inner">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

/** Label/value row. The value is children, so it can be text, a chip or an editable button. */
type FieldCtx = { controlId: string; labelId: string }
const SheetFieldContext = createContext<FieldCtx | null>(null)

/** Ids for the field's control and label, so the label focuses the control. */
export function useSheetField() {
  return use(SheetFieldContext)
}

export function SheetField({
  icon,
  label,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { icon?: IconT; label: string }) {
  const controlId = useId()
  const labelId = useId()
  return (
    <SheetFieldContext value={{ controlId, labelId }}>
      <div
        className={["sheet-field", className].filter(Boolean).join(" ")}
        {...props}
      >
        <label id={labelId} htmlFor={controlId} className="sheet-field-label">
          {icon && <Icon icon={icon} />}
          <span className="sheet-trunc">{label}</span>
        </label>
        <span className="sheet-field-value">{children}</span>
      </div>
    </SheetFieldContext>
  )
}

export { useSheet }
