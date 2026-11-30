"use client"

/*
 * The app's toast region (UI SDK). Show a toast from anywhere with
 * `toast("12 new emails", { action: { label: "Show", onAction } })`.
 */

import {
  Toast,
  ToastAction,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast"

export { toast } from "@ui-sdk/react/toast"

export function AppToasts() {
  return (
    <ToastRegion
      className="toasts"
      side="bottom"
      align="end"
      aria-label="Messages"
    >
      {() => (
        <Toast className="toast">
          <span className="toast-text">
            <ToastTitle className="toast-title" />
            <ToastDescription className="toast-desc" />
          </span>
          <ToastAction className="toast-action" />
        </Toast>
      )}
    </ToastRegion>
  )
}
