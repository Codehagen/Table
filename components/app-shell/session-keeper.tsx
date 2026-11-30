"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

import { useSession } from "@/lib/auth-client"

/*
 * Keeps the session alive while the app is open. useSession fetches
 * /api/auth/get-session on start, every four minutes and when the tab regains
 * focus (lib/auth-client.ts). Each fetch renews the session cache in the
 * cookie, so server components don't have to ask the database.
 *
 * If the user signs out in another tab, or the session is revoked, they are
 * sent to sign-in instead of hitting errors on the next click.
 */
export function SessionKeeper() {
  const { data, isPending, error } = useSession()
  const router = useRouter()
  const signedOut = !isPending && !error && data === null
  useEffect(() => {
    if (signedOut) router.replace("/sign-in")
  }, [signedOut, router])
  return null
}
