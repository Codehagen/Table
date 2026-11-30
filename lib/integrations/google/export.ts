export type SheetExportOptions = {
  rows: "alle" | "klar"
  columns: "synlige" | "alle"
}

export type SheetsState = {
  configured: boolean
  connection: "ok" | "reauth" | null
  email: string | null
  link: {
    url: string
    lastExportedAt: string
    rowCount: number
    options: SheetExportOptions
    /** "Send new rows automatically" is on. */
    autoSync: boolean
  } | null
}

export type ExportCode =
  | "ikke-satt-opp"
  | "ikke-koblet"
  | "reauth"
  | "borte"
  | "travelt"
  | "fant-ikke"
  | "feil"

export type ExportResult =
  | { ok: true; url: string; rows: number; created: boolean }
  | { ok: false; code: ExportCode; error: string }
