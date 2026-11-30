"use client"

/*
 * Whether "Ask" is open, in a tiny store instead of state in Workbook. That way
 * only the button, the frame and the panel re-render when the panel opens, not the
 * whole workbook with the table, and the animation starts on the next frame.
 *
 *   <ChatOpenProvider>
 *     <ChatToggle />                        // in the toolbar
 *     <ChatLayout panel={<AssistantPanel … />}>
 *       <TablePageStage>…</TablePageStage>
 *     </ChatLayout>
 *   </ChatOpenProvider>
 */

import { BubbleChatIcon } from "@hugeicons/core-free-icons"
import { ToolbarButton } from "@ui-sdk/react/toolbar"
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"

import { prefersTouch } from "@/lib/hooks/touch"
import { Icon, Tip } from "../ui"

type Store = {
  get: () => boolean
  set: (next: boolean | ((open: boolean) => boolean)) => void
  subscribe: (fn: () => void) => () => void
}

function createStore(): Store {
  let open = false
  const subs = new Set<() => void>()
  return {
    get: () => open,
    set: (next) => {
      const value = typeof next === "function" ? next(open) : next
      if (value === open) return
      open = value
      for (const fn of subs) fn()
    },
    subscribe: (fn) => {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}

const OpenContext = createContext<Store | null>(null)

export function ChatOpenProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore)
  return <OpenContext value={store}>{children}</OpenContext>
}

/** `[open, setOpen]` for "Ask". */
export function useChatOpen() {
  const store = use(OpenContext)
  if (!store) throw new Error("useChatOpen must be used inside ChatOpenProvider")
  const open = useSyncExternalStore(store.subscribe, store.get, () => false)
  return [open, store.set] as const
}

/** Only the setter: the component doesn't re-render when the panel opens. */
export function useSetChatOpen() {
  const store = use(OpenContext)
  if (!store) throw new Error("useSetChatOpen must be used inside ChatOpenProvider")
  return store.set
}

/**
 * The frame below the toolbar: panel on the left, table on the right. ⌘J
 * opens and closes. The panel stays mounted when closed (inert), so the
 * conversation is kept.
 *
 * The motion is transform only (see .wbk-body in workbook.css): the panel slides in
 * with translateX, and the table moves with translateX at full width, so nothing
 * in the table is recomputed per frame. When opening is done, transform is swapped for
 * a real margin in the same frame (data-settled on the stage), so the sheet and the
 * scrollbar on the right get room. Closing goes the other way. State is set directly
 * on the element, so opening and closing don't need a React render.
 */
export function ChatLayout({
  panel,
  children,
}: {
  panel: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useChatOpen()
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "j") return
      e.preventDefault()
      setOpen((o) => !o)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [setOpen])

  // Attributes are set on the panel and the stage, not the frame: a change on
  // the frame would make the browser recheck styles for the whole table.
  useLayoutEffect(() => {
    const chat = body.current?.querySelector<HTMLElement>(":scope > .wbk-chat")
    const stage = body.current?.querySelector<HTMLElement>(
      ":scope > .page-stage"
    )
    if (!chat || !stage) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (open === chat.hasAttribute("data-open")) return

    if (open) {
      chat.setAttribute("data-open", "")
      stage.setAttribute("data-shift", "")
      if (reduce) settle(stage)
      return
    }
    if (stage.hasAttribute("data-settled") && !reduce) {
      // From margin back to transform without anything moving, then it can slide.
      stage.style.transition = "none"
      stage.removeAttribute("data-settled")
      void stage.offsetWidth
      stage.style.transition = ""
    }
    stage.removeAttribute("data-settled")
    stage.removeAttribute("data-shift")
    chat.removeAttribute("data-open")
    chat.inert = true
  }, [open])

  return (
    <div
      ref={body}
      className="wbk-body"
      onTransitionEnd={(e) => {
        // Opening is done: swap transform for margin (same frame, no jump).
        const t = e.target
        if (
          e.propertyName === "transform" &&
          t instanceof HTMLElement &&
          t.classList.contains("page-stage") &&
          t.hasAttribute("data-shift")
        )
          settle(t)
      }}
    >
      {/* inert until opening is done (settle), so it costs nothing on the first frame. */}
      <div className="wbk-chat" inert>
        {panel}
      </div>
      {children}
    </div>
  )
}

/**
 * Opening is done: margin instead of transform, the panel becomes interactive
 * (inert off), and focus goes to the field. This waits until now because both inert
 * and focus cost a style recalc, which shouldn't happen while something moves. Not on
 * touch: the keyboard would pop up.
 */
function settle(stage: HTMLElement) {
  stage.setAttribute("data-settled", "")
  const chat =
    stage.parentElement?.querySelector<HTMLElement>(":scope > .wbk-chat")
  if (!chat) return
  chat.inert = false
  if (prefersTouch()) return
  chat
    .querySelector<HTMLTextAreaElement>(".chat-input")
    ?.focus({ preventScroll: true })
}

/** "Ask" in the toolbar. */
export function ChatToggle() {
  const [open, setOpen] = useChatOpen()
  return (
    <Tip label="Ask about the table (⌘J)">
      <ToolbarButton
        className="wbk-tbtn"
        aria-pressed={open}
        data-on={open ? "" : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon icon={BubbleChatIcon} size={13} />
        Ask
      </ToolbarButton>
    </Tip>
  )
}
