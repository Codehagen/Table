type Result = { ok: true } | { ok: false; error: string }
const done = async (): Promise<Result> => ({ ok: true })
export const setTableFavorite = (_slug: string, _favorite: boolean) => done()
export const renameTable = (_slug: string, _name: string) => done()
export const setTableLook = (_slug: string, _look: { icon?: string | null; color?: string }) => done()
export const archiveTable = (_slug: string, _archived: boolean) => done()
export async function duplicateTable(
  slug: string
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  return { ok: false, error: "Duplicating is turned off in the showcase" }
}
