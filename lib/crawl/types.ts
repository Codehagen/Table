/** What a website fetch found. Only values that were on the page. */

export type CrawlTier = "local" | "firecrawl" | "none"

export type PageKind = "home" | "contact" | "about"

export type Preflight =
  | "ok"
  | "redirect"
  | "tls"
  | "blocked"
  | "http_5xx"
  | "http_404"
  | "timeout"
  | "network"

export type PageFetch = {
  url: string
  status: number
  etag: string | null
  lastModified: string | null
  contentHash: string | null
}

export type CrawlPerson = {
  name: string
  title: string
  email: string | null
  phone: string | null
}

export type CrawlPage = {
  url: string
  kind: PageKind
  tier: "local" | "firecrawl"
  ok: boolean
}

export type CrawlResult = {
  domain: string
  tier: CrawlTier
  status: "ok" | "empty" | "error"
  preflight: Preflight | "invalid"
  emails: string[]
  phones: string[]
  address: string | null
  people: CrawlPerson[]
  socialLinks: string[]
  description: string | null
  pages: CrawlPage[]
  /** The page the email, phone or text came from. */
  sourceUrl: string | null
  firecrawlCredits: number
  error: string | null
  durationMs: number
  /** The local fetch found an email or phone. */
  localHit: boolean
  firecrawlAttempted: boolean
  /** relaxed-tls when the certificate could not be verified and we read the page anyway. */
  trust: "standard" | "relaxed-tls"
  /** 304 or same content. Do not overwrite saved findings, and do not charge credits. */
  unchanged?: boolean
  /** Pure cache, no new fetch. Must not charge credits. */
  fromCache?: boolean
  fetches?: PageFetch[]
}

export type Extracted = {
  emails: string[]
  phones: string[]
  address: string | null
  people: CrawlPerson[]
  socialLinks: string[]
  description: string | null
}
