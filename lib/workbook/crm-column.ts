/*
 * The "Send to <CRM>" action column: a workbook column that sends the row
 * to the CRM instead of fetching data. The key is `crm-<provider>`.
 * It runs the push (lib/integrations/push), not the credit engine, and
 * costs no credits. "Only run if" and "Run on new rows" work like on other
 * columns. Shared by client and server.
 */

const PROVIDERS = [
  "hubspot",
  "pipedrive",
  "superoffice",
  "salesforce",
  "dynamics",
] as const

export type CrmProvider = (typeof PROVIDERS)[number]

export const crmKey = (provider: CrmProvider) => `crm-${provider}`

/** The CRM a column key sends to, or null for regular columns. */
export function crmProviderOf(key: string): CrmProvider | null {
  const p = key.startsWith("crm-") ? key.slice(4) : ""
  return (PROVIDERS as readonly string[]).includes(p)
    ? (p as CrmProvider)
    : null
}
