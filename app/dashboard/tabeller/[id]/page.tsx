import { Workbook } from "@/components/workbook/workbook"
import { snapshot } from "@/lib/showcase/store"

export const metadata = { title: snapshot.view.name }
export const instant = false

// Reads the route params, so the page renders per request like in Signalt.
export default async function TablePage({ params }: PageProps<"/dashboard/tabeller/[id]">) {
  await params
  return (
    <Workbook
      data={snapshot.view}
      destinations={snapshot.destinations as never}
    />
  )
}
