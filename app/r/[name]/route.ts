import { after } from "next/server"

import recordTable from "@/registry-dist/record-table.json"
import { sql } from "@/lib/oss/db"

/*
 * Serves the shadcn registry items (built by `pnpm registry:build` into
 * registry-dist/) and counts each fetch, so we know how many install them.
 */
const items: Record<string, unknown> = {
  "record-table.json": recordTable,
}

export async function GET(req: Request, ctx: RouteContext<"/r/[name]">) {
  const { name } = await ctx.params
  const item = items[name]
  if (!item) return Response.json({ error: "Not found" }, { status: 404 })

  const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null
  after(async () => {
    if (!sql) return console.warn(`[install] DATABASE_URL is not set; ${name} not counted`)
    await sql`insert into registry_installs (item, user_agent) values (${name.replace(/\.json$/, "")}, ${userAgent})`.catch(
      (e) => console.error("[install] not logged", e)
    )
  })
  return Response.json(item, {
    headers: { "Cache-Control": "no-store" },
  })
}
