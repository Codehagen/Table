export type Provider =
  | "hubspot"
  | "pipedrive"
  | "superoffice"
  | "salesforce"
  | "dynamics"

export type CrmProvider = Exclude<Provider, "google_sheets">
