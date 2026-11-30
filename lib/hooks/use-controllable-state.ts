"use client"

import { useCallback, useState } from "react"

/**
 * Controlled or uncontrolled value, like a native input:
 * `value` + `onChange` control it, otherwise `defaultValue` sets the initial value.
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
