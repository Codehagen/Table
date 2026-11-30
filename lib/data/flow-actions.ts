import { wait } from "@/lib/showcase/store"

type Result =
  | { ok: true; signalId: string | null; added: string[] }
  | { ok: false; error: string; added: string[] }

export async function applyFlowPlan(_slug: string, _input: unknown): Promise<Result> {
  await wait(400)
  return { ok: true, signalId: null, added: [] }
}
