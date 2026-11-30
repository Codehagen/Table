"use server"

import { sql } from "@/lib/oss/db"

export type SubscribeState =
  | { status: "idle" }
  | { status: "done" }
  | { status: "error"; message: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** "Get updates on components like this": stores the address, nothing else. */
export async function subscribe(
  _prev: SubscribeState,
  form: FormData
): Promise<SubscribeState> {
  // Bots fill every field; people never see this one.
  if (form.get("website")) return { status: "done" }
  const email = String(form.get("email") ?? "").trim().toLowerCase()
  if (!EMAIL.test(email) || email.length > 254)
    return { status: "error", message: "That doesn't look like an email address." }
  if (!sql) {
    console.warn("[subscribe] DATABASE_URL is not set; the address was not stored")
    return { status: "done" }
  }
  try {
    await sql`insert into subscribers (email) values (${email}) on conflict (email) do nothing`
    return { status: "done" }
  } catch {
    return { status: "error", message: "Couldn't save it. Try again in a moment." }
  }
}
