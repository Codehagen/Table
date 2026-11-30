"use client"

import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"

/*
 * Extra segment at the end of the breadcrumbs, set by the current page,
 * e.g. the company open in the sheet: "Tables / Accounting firms in Oslo / Equinor ASA".
 */

type Store = {
  get: () => string | null
  set: (label: string | null) => void
  subscribe: (fn: () => void) => () => void
}

function createStore(): Store {
  let tail: string | null = null
  const subs = new Set<() => void>()
  return {
    get: () => tail,
    set: (label) => {
      if (label === tail) return
      tail = label
      for (const fn of subs) fn()
    },
    subscribe: (fn) => {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}

const TailContext = createContext<Store | null>(null)

export function BreadcrumbTailProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore)
  return <TailContext value={store}>{children}</TailContext>
}

/** Sets the tail while the component is mounted. `null` removes it. */
export function useBreadcrumbTail(label: string | null) {
  const store = use(TailContext)
  useEffect(() => {
    if (!store) return
    store.set(label)
    return () => store.set(null)
  }, [store, label])
}

export function useBreadcrumbTailValue() {
  const store = use(TailContext)
  return useSyncExternalStore(
    store?.subscribe ?? (() => () => {}),
    store?.get ?? (() => null),
    () => null
  )
}
