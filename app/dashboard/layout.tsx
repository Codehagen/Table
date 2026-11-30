import { AppShell } from "@/components/app-shell/app-shell"
import "@/components/app-shell/shell.css"
import { UpdatesBar } from "@/components/showcase/updates-bar"
import { snapshot } from "@/lib/showcase/store"

// Client hooks (usePathname, useSearchParams) run at request time, like in Signalt.
export const instant = false

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = snapshot.shell
  return (
    <div className="sc-root">
    <UpdatesBar />
    <AppShell
      user={s.user}
      defaultCollapsed={false}
      credits={s.credits}
      quota={s.quota}
      workspace={s.workspace}
      notifications={s.notifications}
    >
      {children}
    </AppShell>
    </div>
  )
}
