/* Showcase: there is no sign-in. The session is always the demo user. */
import { snapshot } from "@/lib/showcase/store"

export function useSession() {
  return { data: { user: snapshot.shell.user }, isPending: false, error: null }
}
export async function signOut() {}
