import { redirect } from "next/navigation"

import { snapshot } from "@/lib/showcase/store"

/* The showcase has one page. Every other link in the app goes to the table. */
export default function Rest() {
  redirect(`/dashboard/tabeller/${snapshot.view.slug}`)
}
