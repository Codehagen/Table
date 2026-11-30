"use client"

/*
 * The company sheet (Twenty/Attio style), built on Sheet.
 *
 *   <CompanySheet company={c} open={open} onOpenChange={setOpen} onCommit={save}>
 *     <SheetTab value="berikelse" icon={DatabaseSync01Icon}>Enrichment</SheetTab>
 *     <SheetTabPanel value="berikelse">…</SheetTabPanel>
 *   </CompanySheet>
 *
 * Extra tabs come in as children and land right after "Overview".
 * CompanySheetContent is the same content without the Sheet root, for pages that
 * swap content within one and the same sheet.
 */

import {
  Activity01Icon,
  AlertCircleIcon,
  ArrowUpRight01Icon,
  Attachment01Icon,
  Briefcase01Icon,
  Calendar03Icon,
  Call02Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  Delete02Icon,
  FavouriteIcon,
  HashtagIcon,
  Link01Icon,
  Linkedin01Icon,
  Location01Icon,
  Mail01Icon,
  Money03Icon,
  MoreVerticalIcon,
  Note01Icon,
  PencilEdit02Icon,
  Radar01Icon,
  RefreshIcon,
  Robot01Icon,
  Tag01Icon,
  Target02Icon,
  Task01Icon,
  Tick02Icon,
  UserIcon,
  UserMultipleIcon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog"
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox"
import { Input } from "@ui-sdk/react/input"
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useEffect, useRef, useState, type ReactNode } from "react"

import {
  Sheet,
  SheetField,
  SheetFooter,
  SheetHeader,
  SheetSection,
  SheetTab,
  SheetTabPanel,
  SheetTabs,
  SheetTitle,
  useSheetField,
  type SheetProps,
} from "@/components/sheet/sheet"
import { prefersTouch, quietInput } from "@/lib/hooks/touch"
import { useControllableState } from "@/lib/hooks/use-controllable-state"
import {
  faser,
  nok,
  type Company,
  type Fase,
  type Person,
  type Signal,
} from "@/lib/demo/companies"

import { Avatar, DomainChip, PersonChip, TagPill, type TagTone } from "./cells"
import { CompanyLogo } from "./company-logo"
import {
  ActivityPanel,
  EmailsPanel,
  TabCount,
  useCompanySync,
} from "./company-sync"
import { OptionPicker } from "./option-picker"
import { inputPropsFor, type InputKind } from "./record-table/record-table"
import "./records.css"

type IconT = typeof Tick02Icon

function Icon({
  icon,
  size = 14,
  className,
}: {
  icon: IconT
  size?: number
  className?: string
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.6}
      className={className}
      aria-hidden="true"
    />
  )
}

export const faseTone: Record<Fase, TagTone> = {
  New: "blue",
  Qualified: "violet",
  "In talks": "amber",
  "Proposal sent": "teal",
  Won: "green",
  Lost: "gray",
}

/* ───────────── fields ───────────── */

export type CompanyField =
  | "domene"
  | "eier"
  | "fase"
  | "icp"
  | "omsetning"
  | "ansatte"
  | "orgnr"
  | "nace"
  | "kommune"
  | "telefon"
  | "epost"

type FieldDef = {
  key: CompanyField | "linkedin" | "opprettet" | "opprettetAv"
  label: string
  icon: IconT
  kind: "text" | "number" | "domain" | "person" | "tag" | "bool" | "readonly"
}

const groups: { title: string; fields: FieldDef[] }[] = [
  {
    title: "General",
    fields: [
      { key: "domene", label: "Domain", icon: Link01Icon, kind: "domain" },
      { key: "eier", label: "Account owner", icon: UserIcon, kind: "person" },
      { key: "fase", label: "Stage", icon: Tag01Icon, kind: "tag" },
      { key: "icp", label: "ICP", icon: Target02Icon, kind: "bool" },
    ],
  },
  {
    title: "Business",
    fields: [
      {
        key: "omsetning",
        label: "Revenue",
        icon: Money03Icon,
        kind: "number",
      },
      {
        key: "ansatte",
        label: "Employees",
        icon: UserMultipleIcon,
        kind: "number",
      },
      { key: "orgnr", label: "Org no.", icon: HashtagIcon, kind: "text" },
      { key: "nace", label: "Industry", icon: Briefcase01Icon, kind: "text" },
    ],
  },
  {
    title: "Contact",
    fields: [
      { key: "kommune", label: "Address", icon: Location01Icon, kind: "text" },
      {
        key: "linkedin",
        label: "LinkedIn",
        icon: Linkedin01Icon,
        kind: "readonly",
      },
      { key: "telefon", label: "Phone", icon: Call02Icon, kind: "text" },
      { key: "epost", label: "Email", icon: Mail01Icon, kind: "text" },
    ],
  },
  {
    title: "System",
    fields: [
      {
        key: "opprettet",
        label: "Created",
        icon: Calendar03Icon,
        kind: "readonly",
      },
      {
        key: "opprettetAv",
        label: "Created by",
        icon: UserIcon,
        kind: "readonly",
      },
    ],
  },
]

function rawValue(
  c: Company,
  key: FieldDef["key"]
): string | number | boolean | null {
  switch (key) {
    case "linkedin":
      return null
    case "opprettetAv":
      return c.opprettetAv.navn
    case "icp":
      return c.icp
    case "omsetning":
      return c.omsetning || null
    case "ansatte":
      return c.ansatte || null
    default: {
      const v = c[key]
      return typeof v === "string" && v ? v : null
    }
  }
}

function FieldValue({ c, f }: { c: Company; f: FieldDef }) {
  const v = rawValue(c, f.key)
  if (f.kind === "bool")
    return (
      <span className="rec-bool">
        <Icon icon={v ? Tick02Icon : Cancel01Icon} />
        {v ? "True" : "False"}
      </span>
    )
  if (v === null) return <span className="company-empty">{f.label}</span>
  if (f.key === "opprettetAv")
    return c.opprettetAv.type === "system" ? (
      <span className="chip-person">
        <span className="rec-avatar" style={{ width: 14, height: 14 }}>
          <Icon icon={Robot01Icon} size={10} />
        </span>
        System
      </span>
    ) : (
      <PersonChip name={String(v)} />
    )
  if (f.key === "omsetning") return <>NOK {nok.format(Number(v))}M</>
  if (f.kind === "domain") return <DomainChip>{String(v)}</DomainChip>
  if (f.kind === "person") return <PersonChip name={String(v)} />
  if (f.kind === "tag")
    return <TagPill tone={faseTone[v as Fase]}>{String(v)}</TagPill>
  if (f.key === "orgnr")
    return <span className="company-mono">{String(v)}</span>
  return <span className="rec-trunc">{String(v)}</span>
}

function EditableField({
  c,
  f,
  owners,
  onCommit,
}: {
  c: Company
  f: FieldDef
  owners: readonly string[]
  onCommit?: (field: CompanyField, value: string | boolean) => void
}) {
  const [editing, setEditing] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const field = useSheetField()
  useEffect(() => {
    if (editing && !prefersTouch()) input.current?.focus()
  }, [editing])
  const key = f.key as CompanyField
  const kind: InputKind =
    f.key === "epost"
      ? "email"
      : f.key === "telefon"
        ? "tel"
        : f.key === "domene"
          ? "url"
          : f.key === "orgnr"
            ? "numeric"
            : f.kind === "number"
              ? "decimal"
              : "text"
  const readOnly = f.kind === "readonly" || !onCommit

  const v = rawValue(c, f.key)
  const finish = (value: string | null) => {
    if (done.current) return
    done.current = true
    setEditing(false)
    if (value !== null) onCommit?.(key, value)
    requestAnimationFrame(() => btn.current?.focus())
  }

  return (
    <span className="company-value-wrap">
      <button
        ref={btn}
        id={editing ? undefined : field?.controlId}
        type="button"
        className="company-value"
        data-readonly={readOnly ? "" : undefined}
        onClick={() => {
          if (readOnly) return
          if (f.kind === "bool") {
            onCommit?.(key, !v)
            return
          }
          done.current = false
          setEditing(true)
        }}
      >
        <FieldValue c={c} f={f} />
      </button>
      {editing && (f.kind === "person" || f.kind === "tag") && (
        <OptionPicker
          options={
            f.kind === "person"
              ? owners.map((navn) => ({ value: navn }))
              : faser.map((x) => ({ value: x, tone: faseTone[x] }))
          }
          value={v === null ? null : String(v)}
          variant={f.kind}
          aria-label={f.label}
          onValueChange={(val) => finish(val)}
          onDismiss={() => finish(null)}
        />
      )}
      {editing && f.kind !== "person" && f.kind !== "tag" && (
        <form
          className="rec-editor"
          onSubmit={(e) => {
            e.preventDefault()
            finish(input.current?.value ?? "")
          }}
        >
          <Input
            ref={input}
            id={field?.controlId}
            aria-labelledby={field?.labelId}
            defaultValue={v === null ? "" : String(v)}
            {...inputPropsFor(kind)}
            {...quietInput}
            enterKeyHint="done"
            className="rec-editor-input"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault()
                finish(null)
              }
            }}
            onBlur={(e) => finish(e.currentTarget.value)}
          />
        </form>
      )}
    </span>
  )
}

/* ───────────── tabs ───────────── */

function Kpis({ c }: { c: Company }) {
  const cells: { label: string; value: ReactNode }[] = [
    {
      label: "Revenue",
      value: c.omsetning ? `NOK ${nok.format(c.omsetning)}M` : "—",
    },
    { label: "Employees", value: c.ansatte || "—" },
    { label: "Fit", value: `${c.fit} / 100` },
    {
      label: "Stage",
      value: <TagPill tone={faseTone[c.fase]}>{c.fase}</TagPill>,
    },
    { label: "Account owner", value: <PersonChip name={c.eier} /> },
    { label: "Founded", value: c.stiftet },
  ]
  return (
    <div className="company-kpis">
      {cells.map((k) => (
        <div key={k.label} className="company-kpi">
          <span className="company-kpi-label">{k.label}</span>
          <span className="company-kpi-value">{k.value}</span>
        </div>
      ))}
    </div>
  )
}

function TipButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon: IconT
  onClick?: () => void
}) {
  return (
    <Tooltip delay={400}>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="sheet-ibtn"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        <Icon icon={icon} size={13} />
      </TooltipTrigger>
      <TooltipContent className="sheet-tip" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function Empty({
  icon,
  title,
  text,
  cta,
  onCta,
}: {
  icon: IconT
  title: string
  text: string
  cta: string
  onCta?: () => void
}) {
  return (
    <div className="company-empty-state">
      <span className="company-empty-icon">
        <Icon icon={icon} size={16} />
      </span>
      <span className="company-empty-title">{title}</span>
      <span className="company-empty-text">{text}</span>
      <button type="button" className="company-primary" onClick={onCta}>
        {cta}
      </button>
    </div>
  )
}

export type CompanySheetAction =
  | "email"
  | "copy-link"
  | "duplicate"
  | "delete"
  | "open-team"
  | "new-task"
  | "new-note"
  | "connect-inbox"
  | "upload"

/** Placeholders with the same size as company-row, while the list loads. */
function ListSkeleton({
  label,
  rows,
  round = true,
}: {
  label: string
  rows: number
  /** Round icon (avatar) or small square (status icon). */
  round?: boolean
}) {
  return (
    <ul className="company-list" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="company-row skel-row" aria-hidden>
          <span className={round ? "skel-avatar" : "skel-icon15"} />
          <span className="company-row-main">
            <span
              className="skel-text"
              style={{ width: `${55 + ((i * 17) % 30)}%` }}
            />
            <span
              className="skel-text skel-text-sm"
              style={{ width: `${30 + ((i * 11) % 20)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

export type CompanySheetContentProps = {
  company: Company
  /** People at the company. Undefined while loading. */
  team?: Person[]
  /** Events at the company, newest first. Undefined while loading. */
  signals?: Signal[]
  /** Workspace members, for the owner picker. */
  owners?: readonly string[]
  /** Save an edited field. Without it the fields are read-only. */
  onCommit?: (field: CompanyField, value: string | boolean) => void
  onAction?: (action: CompanySheetAction) => void
  tab?: string
  defaultTab?: string
  onTabChange?: (tab: string) => void
  /** Extra <SheetTab>/<SheetTabPanel>, placed after Overview. */
  children?: ReactNode
}

export function CompanySheetContent({
  company: c,
  team,
  signals,
  owners = [],
  onCommit,
  onAction,
  tab,
  defaultTab = "oversikt",
  onTabChange,
  children,
}: CompanySheetContentProps) {
  const [fav, setFav] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [activeTab, setTab] = useControllableState({
    value: tab,
    defaultValue: defaultTab,
    onChange: onTabChange,
  })
  const feed = useCompanySync(c.id, c.navn || "Untitled")
  // "Show" in the toast runs later than the render it was made in; read the latest setter.
  const setTabRef = useRef(setTab)
  useEffect(() => {
    setTabRef.current = setTab
  })
  // "Show": go to Emails, and the new rows get the tint.
  const syncNow = () =>
    feed.syncNow((ids) => {
      setTabRef.current("eposter")
      feed.reveal("emails", ids)
    })
  const [done, setDone] = useState<Set<string>>(() => new Set(["t3"]))
  const short = c.navn.replace(/\s+(AS|ASA|DA)$/, "")
  const tasks = [
    { id: "t1", t: `Follow up proposal to ${c.navn}`, due: "Tomorrow" },
    {
      id: "t2",
      t: `Call ${c.dagligLeder ?? "the CEO"}`,
      due: "Fri, Nov 29",
    },
    { id: "t3", t: "Update ICP assessment", due: "Last week" },
  ]

  return (
    <>
      <SheetHeader>
        <CompanyLogo domain={c.domene} name={c.navn} size="md" />
        <SheetTitle>{c.navn || "Untitled"}</SheetTitle>
      </SheetHeader>
      <SheetTabs value={activeTab} onValueChange={setTab}>
        <SheetTab value="oversikt" icon={DashboardSquare01Icon}>
          Overview
        </SheetTab>
        {children}
        <SheetTab value="aktivitet" icon={Activity01Icon}>
          Activity
        </SheetTab>
        <SheetTab value="signaler" icon={Radar01Icon}>
          Signals
        </SheetTab>
        <SheetTab value="team" icon={UserMultipleIcon}>
          Team
        </SheetTab>
        <SheetTab value="eposter" icon={Mail01Icon}>
          Emails
          <TabCount n={feed.connected ? feed.emails.length : null} />
        </SheetTab>
        <SheetTab value="notater" icon={Note01Icon}>
          Notes
        </SheetTab>
        <SheetTab value="oppgaver" icon={Task01Icon}>
          Tasks
        </SheetTab>
        <SheetTab value="filer" icon={Attachment01Icon}>
          Files
        </SheetTab>

        <SheetTabPanel value="oversikt">
          <Kpis c={c} />
          <h3 className="company-heading">Fields</h3>
          {groups.map((g) => (
            <SheetSection key={g.title} title={g.title} collapsible>
              {g.fields.map((f) => (
                <SheetField key={f.key} icon={f.icon} label={f.label}>
                  <EditableField
                    c={c}
                    f={f}
                    owners={owners}
                    onCommit={onCommit}
                  />
                </SheetField>
              ))}
            </SheetSection>
          ))}
          <SheetSection
            className="company-rel"
            title="Team"
            action={
              <>
                <TipButton
                  label="Open team"
                  icon={ArrowUpRight01Icon}
                  onClick={() => onAction?.("open-team")}
                />
                <TipButton
                  label="Edit team"
                  icon={PencilEdit02Icon}
                  onClick={() => onAction?.("open-team")}
                />
              </>
            }
          >
            <div className="company-chips">
              {team === undefined && (
                <>
                  <span className="company-chip skel-chipph" aria-hidden />
                  <span className="company-chip skel-chipph" aria-hidden />
                </>
              )}
              {team?.length === 0 && (
                <span className="company-muted">
                  No known people yet
                </span>
              )}
              {team?.map((p) => (
                <span key={p.navn} className="company-chip">
                  <PersonChip name={p.navn} />
                </span>
              ))}
            </div>
          </SheetSection>
          <SheetSection className="company-rel" title="Opportunities">
            <div className="company-chips">
              {[`${short} – framework deal 2027`, `${short} – Q1 pilot`].map(
                (m) => (
                  <span key={m} className="company-chip">
                    <Icon icon={Target02Icon} size={13} />
                    <span className="rec-trunc">{m}</span>
                  </span>
                )
              )}
            </div>
          </SheetSection>
        </SheetTabPanel>

        <SheetTabPanel value="aktivitet">
          <ActivityPanel sync={feed} />
        </SheetTabPanel>

        <SheetTabPanel value="signaler">
          {signals === undefined && (
            <ListSkeleton label="Loading signals" rows={4} round={false} />
          )}
          {signals?.length === 0 && (
            <p className="company-muted">
              No signals yet. Changes in Brreg, financials and job postings
              show up here.
            </p>
          )}
          <ul className="company-list">
            {signals?.map((s) => (
              <li key={s.t} className="company-row">
                <Icon
                  icon={s.ok ? CheckmarkCircle02Icon : AlertCircleIcon}
                  size={15}
                  className={s.ok ? "company-ok" : "company-warn"}
                />
                <span className="company-row-main">
                  <span className="rec-trunc">{s.t}</span>
                  <span className="company-small">
                    {s.date} <span className="company-src">{s.src}</span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </SheetTabPanel>

        <SheetTabPanel value="team">
          {team === undefined && <ListSkeleton label="Loading team" rows={3} />}
          {team?.length === 0 && (
            <p className="company-muted">No known people yet.</p>
          )}
          <ul className="company-list">
            {team?.map((p) => (
              <li key={p.navn} className="company-row">
                <Avatar name={p.navn} size={24} />
                <span className="company-row-main">
                  <span>
                    <span className="company-strong">{p.navn}</span>{" "}
                    <span className="company-muted">{p.rolle}</span>
                  </span>
                  <span className="company-small">
                    {[p.epost, p.tlf].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="company-link-btn"
            onClick={() => onAction?.("open-team")}
          >
            + Add person
          </button>
        </SheetTabPanel>

        <SheetTabPanel value="eposter">
          <EmailsPanel
            sync={feed}
            onSync={syncNow}
            empty={
              <Empty
                icon={Mail01Icon}
                title="No emails yet"
                text="Connect your inbox to see emails with this company here."
                cta="Connect inbox"
                onCta={feed.connect}
              />
            }
          />
        </SheetTabPanel>
        <SheetTabPanel value="notater">
          <Empty
            icon={Note01Icon}
            title="No notes"
            text="Write down what you learn about the company, so the whole team sees it."
            cta="New note"
            onCta={() => onAction?.("new-note")}
          />
        </SheetTabPanel>
        <SheetTabPanel value="oppgaver">
          <ul className="company-list">
            {tasks.map((t) => {
              const on = done.has(t.id)
              return (
                <li key={t.id} className="company-row">
                  <Checkbox
                    className="rec-check"
                    checked={on}
                    aria-label={`Complete: ${t.t}`}
                    onCheckedChange={(v) =>
                      setDone((s) => {
                        const n = new Set(s)
                        if (v) n.add(t.id)
                        else n.delete(t.id)
                        return n
                      })
                    }
                  >
                    <CheckboxIndicator className="rec-check-ind">
                      <Icon icon={Tick02Icon} size={10} />
                    </CheckboxIndicator>
                  </Checkbox>
                  <span className={on ? "rec-trunc company-done" : "rec-trunc"}>
                    {t.t}
                  </span>
                  <span className="company-small company-push">{t.due}</span>
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            className="company-link-btn"
            onClick={() => onAction?.("new-task")}
          >
            + New task
          </button>
        </SheetTabPanel>
        <SheetTabPanel value="filer">
          <Empty
            icon={Attachment01Icon}
            title="No files"
            text="Upload contracts, proposals and decks."
            cta="Upload file"
            onCta={() => onAction?.("upload")}
          />
        </SheetTabPanel>
      </SheetTabs>
      <SheetFooter>
        <Menu
          onAction={(v) => {
            if (v === "delete") setConfirmDelete(true)
            else if (v === "sync") void syncNow()
            else onAction?.(v as CompanySheetAction)
          }}
        >
          <MenuTrigger className="sheet-ibtn" aria-label="More options">
            <Icon icon={MoreVerticalIcon} size={13} />
          </MenuTrigger>
          <MenuContent
            className="rec-pop"
            side="top"
            align="end"
            sideOffset={6}
          >
            <MenuItem
              value="sync"
              className="rec-item"
              disabled={!feed.connected || feed.busy}
            >
              <Icon icon={RefreshIcon} className="rec-item-icon" />
              Sync now
            </MenuItem>
            <MenuItem value="copy-link" className="rec-item">
              <Icon icon={Link01Icon} className="rec-item-icon" />
              Copy link
            </MenuItem>
            <MenuItem value="duplicate" className="rec-item">
              <Icon icon={Copy01Icon} className="rec-item-icon" />
              Duplicate
            </MenuItem>
            <MenuSeparator className="rec-sep" />
            <MenuItem value="delete" className="rec-item company-danger">
              <Icon icon={Delete02Icon} />
              Delete
            </MenuItem>
          </MenuContent>
        </Menu>
        <Tooltip delay={400}>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="sheet-ibtn"
                aria-label="Favorite"
                aria-pressed={fav}
                data-on={fav ? "" : undefined}
                onClick={() => setFav((f) => !f)}
              />
            }
          >
            <Icon icon={FavouriteIcon} size={13} />
          </TooltipTrigger>
          <TooltipContent className="sheet-tip" sideOffset={6}>
            {fav ? "Remove favorite" : "Favorite"}
          </TooltipContent>
        </Tooltip>
        <button
          type="button"
          className="company-outline"
          onClick={() => onAction?.("email")}
        >
          <Icon icon={Mail01Icon} size={13} />
          Send email
        </button>
      </SheetFooter>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogBackdrop className="confirm-backdrop" />
        <AlertDialogContent className="confirm">
          <AlertDialogTitle className="confirm-title">
            Delete {c.navn || "this record"}?
          </AlertDialogTitle>
          <AlertDialogDescription className="confirm-text">
            This can’t be undone.
          </AlertDialogDescription>
          <div className="confirm-actions">
            <AlertDialogClose className="company-outline">
              Cancel
            </AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              className="confirm-danger"
              onClick={() => onAction?.("delete")}
            >
              Delete
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export type CompanySheetProps = Omit<SheetProps, "children"> &
  CompanySheetContentProps

/** The company sheet as its own sheet. */
export function CompanySheet({
  company,
  team,
  signals,
  owners,
  onCommit,
  onAction,
  tab,
  defaultTab,
  onTabChange,
  children,
  ...sheet
}: CompanySheetProps) {
  return (
    <Sheet {...sheet}>
      <CompanySheetContent
        company={company}
        team={team}
        signals={signals}
        owners={owners}
        onCommit={onCommit}
        onAction={onAction}
        tab={tab}
        defaultTab={defaultTab}
        onTabChange={onTabChange}
      >
        {children}
      </CompanySheetContent>
    </Sheet>
  )
}
