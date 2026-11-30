import type { RunIf } from "@/lib/workbook/run-if"
import { ROW_FIELDS } from "@/lib/data/workbook-view"
import { ok, snapshot, wait } from "@/lib/showcase/store"

type Result = { ok: true } | { ok: false; error: string }

export type RowField =
  | (typeof ROW_FIELDS)[number]
  | "fase"
  | "eier"
  | "icp"
  | `x:${string}`

export type CompanyDetails = {
  team: { navn: string; rolle: string; epost: string; tlf: string }[]
  signals: { t: string; date: string; src: string; ok: boolean }[]
}

const saved = async (): Promise<Result> => ok

export const updateRowField = (_slug: string, _rowId: string, _field: RowField, _value: string | boolean) => saved()
export const addRows = (_slug: string, _ids: string[]) => saved()
export const deleteRows = (_slug: string, _ids: string[]) => saved()
export const addColumn = (_slug: string, _col: unknown) => saved()
export const saveColumnLayout = (_slug: string, _layout: { order?: string[]; hidden?: string[] }) => saved()
export const setColumnAutoRun = (_slug: string, _key: string, _weekly: number | null, _since?: string) => saved()
export const setColumnRunIf = (_slug: string, _key: string, _runIf: RunIf | null) => saved()

export async function getCompanyDetails(_slug: string, rowId: string): Promise<CompanyDetails | null> {
  await wait(250)
  const row = snapshot.view.rows.find((r) => r.id === rowId)
  if (!row) return null
  const c = row.company
  return {
    team: c.dagligLeder
      ? [{ navn: c.dagligLeder, rolle: "CEO", epost: c.epost ?? "", tlf: c.telefon ?? "" }]
      : [],
    signals: row.signal ? [{ t: row.signal.text, date: row.signal.at, src: "Brreg", ok: true }] : [],
  }
}
