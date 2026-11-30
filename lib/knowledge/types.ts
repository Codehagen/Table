/*
 * Knowledge: what Signalt knows about the customer's own company, ICP and the person
 * who is signed in. The contract between the data layer (lib/data/knowledge*.ts) and the page
 * (components/knowledge). Plain TypeScript, no server dependencies.
 *
 * Rule, like Quincy: what the user wrote themselves (provenance "user") must never
 * be overwritten by a new run.
 */

/**
 * The sections, in the order the page shows them. "Buyers" and "Market" are
 * gone: who to call sits under each ICP segment, and the market rarely said
 * anything the sources didn't. Old rows with those keys are not shown.
 */
export const KNOWLEDGE_KEYS = ["selskap", "icp", "signaler"] as const
export type KnowledgeKey = (typeof KNOWLEDGE_KEYS)[number] | "meg"

export const KNOWLEDGE_TITLES: Record<KnowledgeKey, string> = {
  selskap: "About the company",
  icp: "Ideal customer (ICP)",
  signaler: "Buying signals",
  meg: "About you",
}

/** inferred: written by Signalt. user: written or edited by a person. */
export type Provenance = "inferred" | "user"

export type KnowledgeSourceKind =
  | "nettside"
  | "enhetsregisteret"
  | "regnskap"
  | "roller"
  | "bruker"

export type KnowledgeSource = {
  kind: KnowledgeSourceKind
  /** Short text, e.g. "volar.no/tjenester" or "Enhetsregisteret". */
  label: string
  url?: string
}

/** Sub-segment, like Clay's "Commercial Property Owners" under ICP. */
export type KnowledgeSegment = {
  id: string
  name: string
  body: string
  /**
   * The company search for the segment, as a query string
   * ("bransje=43&fylke=Nordland&amin=5"). ICP only. The user's edits to
   * the text do not touch it.
   */
  search?: string
  /** Number of matches for search right now. Computed on read, not stored. */
  count?: number
  /**
   * The id of the saved signal that follows search ("Follow"), when there
   * is one. Computed on read, not stored.
   */
  followed?: string
}

/**
 * A question Signalt asks when the sources don't answer something that changes the ICP
 * or the search. Stored in knowledge_profile.questions, with the answer, so a new
 * run doesn't ask again.
 */
export type KnowledgeQuestion = {
  id: string
  text: string
  /** 2–4 quick answers when the answers are few (regions, sizes). */
  options?: string[]
  status: "open" | "answered" | "skipped"
  answer: string | null
  /** ISO time. */
  askedAt: string
  /** ISO time of the answer or "Skip". */
  answeredAt: string | null
}

/** The reply to answer/skip. rewrite: the run that followed the last question. */
export type AnswerQuestion = {
  open: number
  rewrite: KnowledgeResult<WriteKnowledge> | null
}

/**
 * body is plain text: paragraphs separated by a blank line, bullets as "- text",
 * and heading lines that end with a colon ("Why they fit:").
 */
export type KnowledgeSection = {
  key: KnowledgeKey
  title: string
  body: string
  segments: KnowledgeSegment[]
  provenance: Provenance
  sources: KnowledgeSource[]
  /** ISO time. */
  updatedAt: string
  /** Name of the person who edited last, or null when Signalt wrote it. */
  editedBy: string | null
  /** There is a previous version to go back to. */
  canUndo: boolean
}

export type KnowledgeCompany = {
  orgnr: string
  name: string
  municipality: string | null
  naceLabel: string | null
  employees: number | null
  /** Operating revenue in whole NOK. */
  revenue: number | null
  accountsYear: number | null
}

/** A company the user picked as an example of a good customer. */
export type KnowledgeCustomer = { orgnr: string; name: string }

/**
 * "Customers you like": the example customers and the answer to what made them
 * buy. Stored in knowledge_profile.customers.
 */
export type KnowledgeCustomers = {
  list: KnowledgeCustomer[]
  trigger: string | null
}

export type KnowledgeProfile = {
  url: string | null
  domain: string | null
  company: KnowledgeCompany | null
  /** tom: never run. klar: sections exist. feil: the last run failed. */
  status: "tom" | "klar" | "feil"
  error: string | null
  /** ISO time of the last successful run. */
  generatedAt: string | null
}

/** The signed-in user, as the registers and the workspace know them. */
export type KnowledgeMe = {
  name: string
  email: string
  /** Role in the company from the roles register, e.g. "CEO". */
  registerRole: string | null
}

export type KnowledgeView = {
  profile: KnowledgeProfile
  /** The workspace's sections in KNOWLEDGE_KEYS order, only those that exist. */
  sections: KnowledgeSection[]
  /** "About you" for the signed-in user, or null before it is written. */
  me: KnowledgeSection | null
  meFacts: KnowledgeMe
  /** Suggested URL from the email domain (not gmail and the like). */
  suggestedUrl: string | null
  /** The questions Signalt has asked, open and answered. */
  questions: KnowledgeQuestion[]
  /** The customers the user picked as examples. Empty list: none picked. */
  customers: KnowledgeCustomers
}

export type KnowledgeResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

/** Step 1: find the company behind the URL, name or org no. */
export type FoundCompany = {
  /** Null when the company has no website we know of. */
  domain: string | null
  company: KnowledgeCompany | null
  /** When the domain gave no single sure match: companies the user can pick from. */
  candidates: KnowledgeCompany[]
}

/**
 * Step 1 from the "Your company" field, which understands URL, name and
 * org no. hasWebsite: step 2 (the website) has something to read.
 */
export type StartedCompany = FoundCompany & {
  input: "domain" | "name" | "orgnr"
  hasWebsite: boolean
}

/** Step 2: the website. */
export type ReadWebsite = { pages: number; description: string | null }

/** Step 3: the registers. */
export type ReadRegister = {
  employees: number | null
  revenue: number | null
  roles: number
  registerRole: string | null
}

/** Steps 4 and 5: the language model writes. kept is sections the user owns. */
export type WriteKnowledge = { written: KnowledgeKey[]; kept: KnowledgeKey[] }

/**
 * Step 4: the ICP and the searches, written first and alone so the page can show "Find N
 * companies" while the rest is written. total is the sum of matches in the segments.
 */
export type WriteIcp = WriteKnowledge & {
  segments: number
  total: number | null
  /**
   * The ICP as it stands now, with match counts. The page shows it right away:
   * the update from the server waits until the next step is done.
   */
  section: KnowledgeSection | null
}

export type KnowledgeEdit = { body: string; segments: KnowledgeSegment[] }

/** Previous version of a section, for one-step undo. Stored in knowledge_section.previous. */
export type KnowledgeSnapshot = {
  title: string
  body: string
  segments: KnowledgeSegment[]
  provenance: Provenance
  sources: KnowledgeSource[]
  editedById: string | null
}
