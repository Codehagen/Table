// DEMO DATA. The tables the seed script puts in the demo workspace, and that
// the lab shows. The app reads the tables from the database (lib/data/workbooks.ts).

import type { SideTable } from "@/components/app-shell/nav"

/** The workspace the seed script creates. Only it sees the demo companies in company search. */
export const DEMO_WORKSPACE_ID = "demo-workspace"

export const tables: SideTable[] = [
  {
    id: "regnskap-oslo",
    name: "Accounting firms in Oslo",
    color: "oklch(0.549 0.172 260.4)",
    status: "kjorer",
    fav: true,
  },
  {
    id: "bygg-nord",
    name: "Construction firms in Northern Norway",
    color: "oklch(0.597 0.139 47.3)",
    status: "klar",
  },
  {
    id: "messe-leads",
    name: "Trade show leads, November",
    color: "oklch(0.56 0.089 190)",
    status: "feil",
  },
  {
    id: "nye-as",
    name: "New companies with capital",
    color: "oklch(0.533 0.168 294.9)",
    status: "klar",
  },
]
