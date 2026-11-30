"use client"

/*
 * The thin bar above the showcase: says it's demo data, links to the repo,
 * and takes an email so people can follow what Codehagen builds next.
 *
 * The form and the thank-you share one grid cell, so swapping them is a
 * crossfade that never moves anything else in the bar.
 */

import { GithubIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useActionState, useEffect, useRef, useState } from "react"

import { subscribe, type SubscribeState } from "@/app/actions"

import "./showcase.css"

export const REPO_URL = "https://github.com/codehagen/signalt-table"
export const AUTHOR_URL = "https://github.com/codehagen"

export function UpdatesBar() {
  const [state, action, pending] = useActionState<SubscribeState, FormData>(
    subscribe,
    { status: "idle" }
  )
  const input = useRef<HTMLInputElement>(null)
  // The error shows after a submit and clears as soon as the address is edited.
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (state.status === "error") setError(state.message)
  }, [state])
  const done = state.status === "done"

  return (
    <div className="sc-bar" role="region" aria-label="About this demo">
      <p className="sc-note">
        <span className="sc-tag">Demo data</span>
        <span className="sc-text">
          Signalt&rsquo;s enrichment table, running on a static snapshot.
        </span>
      </p>
      <div className="sc-right">
        <div className="sc-swap" data-done={done || undefined}>
          <form
            className="sc-form"
            action={action}
            noValidate
            inert={done}
            aria-hidden={done || undefined}
            onSubmit={(e) => {
              const el = input.current
              if (el && !el.checkValidity()) {
                e.preventDefault()
                setError(
                  el.value.trim()
                    ? "That doesn't look like an email address."
                    : "Enter your email address."
                )
                el.focus()
              }
            }}
          >
            <span className="sc-by">
              Made by{" "}
              <a href={AUTHOR_URL} target="_blank" rel="noreferrer">
                Codehagen
              </a>
              .
            </span>
            <label htmlFor="sc-email" className="sc-label">
              Get my next open-source drop first
            </label>
            <span className="sc-field">
              <input
                ref={input}
                id="sc-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                spellCheck={false}
                enterKeyHint="send"
                placeholder="you@company.com"
                className="sc-input"
                aria-invalid={error ? true : undefined}
                aria-describedby="sc-error"
                onChange={() => error && setError(null)}
              />
              <span
                id="sc-error"
                className="sc-error"
                role="alert"
                data-shown={error ? true : undefined}
              >
                {error}
              </span>
            </span>
            <input
              name="website"
              tabIndex={-1}
              autoComplete="off"
              className="sc-trap"
              aria-hidden="true"
            />
            <button type="submit" className="sc-btn" disabled={pending}>
              {pending ? "Saving…" : "Count me in"}
            </button>
          </form>
          <p className="sc-done" role="status" aria-hidden={!done || undefined}>
            {done && (
              <>
                <svg
                  viewBox="0 0 12 12"
                  width="12"
                  height="12"
                  className="sc-check"
                  aria-hidden="true"
                >
                  <path d="M2.4 6.3 4.9 8.7 9.6 3.5" pathLength={1} />
                </svg>
                You&rsquo;re in. Talk soon.
              </>
            )}
          </p>
        </div>
        <a className="sc-gh" href={REPO_URL} target="_blank" rel="noreferrer">
          <HugeiconsIcon icon={GithubIcon} size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>GitHub</span>
        </a>
      </div>
    </div>
  )
}
