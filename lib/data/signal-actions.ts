type Result = { ok: true } | { ok: false; error: string }
export async function setSignalPaused(_id: string, _paused: boolean): Promise<Result> {
  return { ok: true }
}
export async function disconnectSignalTable(_id: string): Promise<Result> {
  return { ok: true }
}
