/*
 * Shared types for the integrations. Provider-agnostic: a workbook row
 * becomes a PushRecord, and each connector (hubspot/, later
 * pipedrive/ and superoffice/) maps it to its own format.
 */

/** The company as we send it. Empty fields are not sent (never overwrite). */
export type PushCompany = {
  /** Nine digits, no spaces. The idempotency key in every CRM. */
  orgnr: string
  name: string
  domain: string | null
  municipality: string | null
  county: string | null
  employees: number | null
  /** Latest known operating revenue in NOK. */
  revenueNok: number | null
  foundedYear: number | null
}

export type PushContact = {
  /** Our contact, when the person exists in the contact table. */
  contactId: string | null
  name: string | null
  email: string
  phone: string | null
  title: string | null
}

export type PushRecord = {
  rowId: string
  company: PushCompany
  contact: PushContact | null
}

/** A row that cannot be sent, with the reason. */
export type PushSkip = { rowId: string; code: string; message: string }

export type ItemResult =
  | {
      ok: true
      externalId: string
      externalUrl: string | null
      created: boolean
    }
  | { ok: false; code: string; message: string }

/*
 * Errors from a provider, sorted by what we do with them. The runner
 * (workflows/push-run.ts) turns them into retries or a stop.
 */

/** Try again later. retryAfterMs comes from Retry-After when the provider sends it. */
export class RetryableProviderError extends Error {
  constructor(
    message: string,
    readonly retryAfterMs: number
  ) {
    super(message)
  }
}

/** The token does not work. An admin has to reconnect the connection. */
export class ReauthRequiredError extends Error {}

/** Bad request. Retrying will not help. */
export class ProviderRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    /** Required properties the provider said were missing. Names only, never values. */
    readonly missing: string[] = []
  ) {
    super(message)
  }
}
