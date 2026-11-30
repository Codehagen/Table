import {
  BookOpen01Icon,
  Briefcase01Icon,
  Building03Icon,
  Delete02Icon,
  Download04Icon,
  FunctionIcon,
  MailSend01Icon,
  Megaphone01Icon,
  Settings01Icon,
  UserAccountIcon,
  UserMultipleIcon,
  DashboardSquare01Icon,
  Home01Icon,
  InboxIcon,
  LeftToRightListBulletIcon,
  Notification01Icon,
  PlugSocketIcon,
  Radar01Icon,
  StarIcon,
  Table01Icon,
  Target02Icon,
  Task01Icon,
  WorkflowSquare01Icon,
} from "@hugeicons/core-free-icons"

export type Icon = typeof Home01Icon

export type NavItem = {
  href: string
  label: string
  icon: Icon
  count?: number
  /** Count is shown as an orange badge (unread). */
  dot?: boolean
  /** Neutral "Beta" chip after the label. */
  beta?: boolean
}

export const BASE = "/dashboard"

/*
 * The sidebar follows Clay's structure, in our own style. Items without
 * their own page hit the placeholder in app/dashboard/[...slug] until built.
 * `primary` and `workspace` below are only used by the lab.
 */
export const sideNav: NavItem[] = [
  { href: BASE, label: "Home", icon: Home01Icon },
  { href: `${BASE}/agent`, label: "Agent", icon: Task01Icon, beta: true },
  {
    href: `${BASE}/kunnskap`,
    label: "Knowledge",
    icon: BookOpen01Icon,
  },
  {
    href: `${BASE}/arbeidsflyter`,
    label: "Workflows",
    icon: WorkflowSquare01Icon,
    beta: true,
  },
]

/*
 * Tables have no top-level item (like Clay's "Tables & workbooks"): they
 * sit in the TABLES group, and the overview is reached from its last row.
 */
export const allTables: NavItem = {
  href: `${BASE}/tabeller`,
  label: "All tables",
  icon: Table01Icon,
}

/**
 * Cookie that remembers which tables have their subpages expanded in the
 * sidebar: slugs separated by dots (slugs never contain dots).
 */
export const OPEN_TABLES_COOKIE = "signalt_tables_open"

/** How many tables show before "Show N more". The open one always shows. */
export const SIDE_TABLES_MAX = 5

export type NavGroup = { label: string; icon: Icon; items: NavItem[] }

/** The FIND LEADS group in the sidebar. */
export const findLeads: NavGroup = {
  label: "Find leads",
  icon: Target02Icon,
  items: [
    {
      href: `${BASE}/finn/personer`,
      label: "People",
      icon: UserMultipleIcon,
    },
    { href: `${BASE}/selskaper`, label: "Companies", icon: Building03Icon },
    {
      href: `${BASE}/finn/stillinger`,
      label: "Jobs",
      icon: Briefcase01Icon,
    },
  ],
}

export const orchestration: NavItem[] = [
  { href: `${BASE}/signaler`, label: "Signals", icon: Radar01Icon },
  { href: `${BASE}/annonser`, label: "Ads", icon: Megaphone01Icon },
  { href: `${BASE}/sekvenser`, label: "Sequences", icon: MailSend01Icon },
  { href: `${BASE}/agenter`, label: "Agents", icon: UserAccountIcon },
  { href: `${BASE}/funksjoner`, label: "Functions", icon: FunctionIcon },
]

/** Bottom of the sidebar, above the user. */
export const sideBottom: NavItem[] = [
  { href: `${BASE}/eksporter`, label: "Export", icon: Download04Icon },
  { href: `${BASE}/papirkurv`, label: "Trash", icon: Delete02Icon },
  {
    href: `${BASE}/innstillinger`,
    label: "Settings",
    icon: Settings01Icon,
  },
]

export const primary: NavItem[] = [
  { href: BASE, label: "Home", icon: Home01Icon },
  { href: `${BASE}/agent`, label: "Agent", icon: Task01Icon },
  {
    href: `${BASE}/innboks`,
    label: "Inbox",
    icon: InboxIcon,
    count: 3,
    dot: true,
  },
  { href: `${BASE}/favoritter`, label: "Favorites", icon: StarIcon },
  {
    href: `${BASE}/varsler`,
    label: "Notifications",
    icon: Notification01Icon,
    count: 12,
  },
]

export const workspace: NavItem[] = [
  { href: `${BASE}/oversikt`, label: "Overview", icon: DashboardSquare01Icon },
  { href: `${BASE}/tabeller`, label: "Tables", icon: Table01Icon },
  { href: `${BASE}/lister`, label: "Lists", icon: LeftToRightListBulletIcon },
  { href: `${BASE}/signaler`, label: "Signals", icon: Radar01Icon },
  {
    href: `${BASE}/arbeidsflyter`,
    label: "Workflows",
    icon: WorkflowSquare01Icon,
  },
  { href: `${BASE}/selskaper`, label: "Company search", icon: Building03Icon },
  {
    href: `${BASE}/integrasjoner`,
    label: "Integrations",
    icon: PlugSocketIcon,
  },
]

export type TableStatus = "kjorer" | "klar" | "feil"

export type SideTable = {
  id: string
  name: string
  color: string
  /** Key in table-icons.ts; empty means the table icon. */
  icon?: string | null
  status: TableStatus
  fav?: boolean
}

export const tableStatus: Record<
  TableStatus,
  { label: string; color: string }
> = {
  kjorer: { label: "Running enrichment", color: "var(--amber)" },
  klar: { label: "Ready", color: "var(--green)" },
  feil: { label: "Last run failed", color: "var(--red)" },
}

/** A table's subpages. Export is a dialog over the table (?eksport). */
export const tableTabs = [
  { path: "", label: "Table" },
  { path: "/kjoringer", label: "Runs" },
  { path: "?eksport", label: "Export" },
]

/** Breadcrumb names, keyed by URL segment. */
export const segmentNames: Record<string, string> = {
  agent: "Agent",
  innboks: "Inbox",
  favoritter: "Favorites",
  varsler: "Notifications",
  oversikt: "Overview",
  tabeller: "Tables",
  lister: "Lists",
  signaler: "Signals",
  arbeidsflyter: "Workflows",
  selskaper: "Companies",
  integrasjoner: "Integrations",
  innstillinger: "Settings",
  hjelp: "Help & resources",
  kunnskap: "Knowledge",
  finn: "Find leads",
  personer: "People",
  stillinger: "Jobs",
  malgrupper: "Audiences",
  annonser: "Ads",
  sekvenser: "Sequences",
  agenter: "Agents",
  funksjoner: "Functions",
  eksporter: "Export",
  papirkurv: "Trash",
  kjoringer: "Runs",
  eksport: "Export",
}
