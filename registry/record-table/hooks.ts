"use client"

/* Small helpers for RecordTable. */

import { useCallback, useState } from "react"

/** Coarse pointer (touch). Used to skip autofocus and avoid opening the keyboard. */
export function prefersTouch() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse)").matches
  )
}

/** Shared attributes for data fields where browser suggestions and password helpers are just noise. */
export const quietInput = {
  spellCheck: false,
  autoComplete: "off",
  autoCorrect: "off",
  "data-1p-ignore": "",
  "data-lpignore": "true",
} as const





/**
 * Controlled or uncontrolled value, like a native input:
 * `value` + `onChange` control it, otherwise `defaultValue` gives the initial value.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: {
  value: T | undefined
  defaultValue: T
  onChange?: (next: T) => void
}) {
  const [inner, setInner] = useState(defaultValue)
  const controlled = value !== undefined
  const current = controlled ? value : inner

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const v =
        typeof next === "function" ? (next as (p: T) => T)(current) : next
      if (Object.is(v, current)) return
      if (!controlled) setInner(v)
      onChange?.(v)
    },
    [controlled, current, onChange]
  )
  return [current, set] as const
}
