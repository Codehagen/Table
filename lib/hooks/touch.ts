/** Coarse pointer (touch). Used to skip autofocus so the keyboard does not open. */
export function prefersTouch() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse)").matches
  )
}

/** Shared attributes for data fields where browser suggestions and password managers are just noise. */
export const quietInput = {
  spellCheck: false,
  autoComplete: "off",
  autoCorrect: "off",
  "data-1p-ignore": "",
  "data-lpignore": "true",
} as const
