import type { ExportResult, SheetsState } from "./export"

export async function getSheetsState(_slug: string): Promise<SheetsState> {
  return { configured: false, connection: null, email: null, link: null }
}
export async function exportToGoogleSheets(
  _slug: string,
  _input: { rows: string; columns: string; mode: string }
): Promise<ExportResult> {
  return { ok: false, code: "ikke-satt-opp", error: "Google Sheets is turned off in the showcase" }
}
export async function setGoogleSheetsAutoSync(
  _slug: string,
  _on: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  return { ok: true }
}
