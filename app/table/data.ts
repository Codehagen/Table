import type { AgentColumn } from "@/lib/webmcp/table-agent"

export type Company = {
  id: string
  name: string
  domain: string
  /** City. The filmed request says "Oslo" / "kommune". */
  city: string
  owner: string | null
  stage: string
  /** Revenue in million NOK (omsetning). */
  revenue: number | null
  employees: number
  founded: string
  active: boolean
}

export const owners = ["Ava Larsen", "Noah Berg", "Mia Holm", "Liam Dahl", "Ella Strand"]
export const stages = [
  { value: "Lead", tone: "gray" },
  { value: "Qualified", tone: "blue" },
  { value: "Demo", tone: "violet" },
  { value: "Negotiation", tone: "amber" },
  { value: "Won", tone: "green" },
  { value: "Churned", tone: "teal" },
] as const

export const cities = [
  "Oslo",
  "Bergen",
  "Trondheim",
  "Stavanger",
  "Tromsø",
  "Kristiansand",
  "Drammen",
  "Ålesund",
] as const

type Seed = {
  name: string
  domain: string
  city: string
  revenue: number | null
  employees: number
  stage: (typeof stages)[number]["value"]
  founded: string
  active?: boolean
  owner?: string | null
}

// Real Norwegian companies, placed in the city they are known for, plus a few
// smaller Oslo firms so "only Oslo, sorted by revenue" is obvious on screen.
const seeds: Seed[] = [
  { name: "Equinor ASA", domain: "equinor.com", city: "Stavanger", revenue: 1760, employees: 21000, stage: "Won", founded: "1972-09" },
  { name: "DNB Bank ASA", domain: "dnb.no", city: "Oslo", revenue: 980, employees: 9800, stage: "Won", founded: "2003-11" },
  { name: "Schibsted ASA", domain: "schibsted.com", city: "Oslo", revenue: 1520, employees: 5000, stage: "Negotiation", founded: "1839-05" },
  { name: "Vipps MobilePay AS", domain: "vipps.no", city: "Oslo", revenue: 640, employees: 800, stage: "Won", founded: "2015-02" },
  { name: "Kahoot! ASA", domain: "kahoot.com", city: "Oslo", revenue: 412, employees: 450, stage: "Qualified", founded: "2012-08" },
  { name: "FINN.no AS", domain: "finn.no", city: "Oslo", revenue: 318, employees: 380, stage: "Won", founded: "2000-03" },
  { name: "Oda AS", domain: "oda.com", city: "Oslo", revenue: 275, employees: 600, stage: "Demo", founded: "2013-06" },
  { name: "Nordic Semiconductor ASA", domain: "nordicsemi.com", city: "Trondheim", revenue: 540, employees: 1400, stage: "Negotiation", founded: "1983-01" },
  { name: "Lerøy Seafood Group ASA", domain: "leroyseafood.com", city: "Bergen", revenue: 890, employees: 4500, stage: "Won", founded: "1939-04" },
  { name: "Aker Solutions ASA", domain: "akersolutions.com", city: "Stavanger", revenue: 720, employees: 11000, stage: "Qualified", founded: "1841-01" },
  { name: "Telenor ASA", domain: "telenor.com", city: "Oslo", revenue: 1100, employees: 14000, stage: "Won", founded: "1855-12" },
  { name: "Cognite AS", domain: "cognite.com", city: "Oslo", revenue: 188, employees: 700, stage: "Demo", founded: "2016-09" },
  { name: "Gelato AS", domain: "gelato.com", city: "Oslo", revenue: 142, employees: 280, stage: "Qualified", founded: "2007-04" },
  { name: "reMarkable AS", domain: "remarkable.com", city: "Oslo", revenue: 74, employees: 500, stage: "Negotiation", founded: "2013-01" },
  { name: "Otovo AS", domain: "otovo.com", city: "Oslo", revenue: 96, employees: 220, stage: "Lead", founded: "2016-03" },
  { name: "No Isolation AS", domain: "noisolation.com", city: "Oslo", revenue: 28, employees: 70, stage: "Demo", founded: "2015-10" },
  { name: "Kvist Regnskap AS", domain: "kvist.no", city: "Oslo", revenue: 9.4, employees: 12, stage: "Lead", founded: "2018-02" },
  { name: "Bjørvika Eiendom AS", domain: "bjorvika.no", city: "Oslo", revenue: 246, employees: 38, stage: "Won", founded: "2003-06" },
  { name: "SpareBank 1 Nord-Norge", domain: "snn.no", city: "Tromsø", revenue: 260, employees: 900, stage: "Qualified", founded: "1989-01" },
  { name: "Vizrt Group AS", domain: "vizrt.com", city: "Bergen", revenue: 210, employees: 600, stage: "Demo", founded: "1999-07" },
  { name: "DeepOcean Group", domain: "deepoceangroup.com", city: "Bergen", revenue: 156, employees: 1100, stage: "Negotiation", founded: "2011-05" },
  { name: "Kongsberg Gruppen ASA", domain: "kongsberg.com", city: "Kongsberg", revenue: 430, employees: 12000, stage: "Won", founded: "1814-03" },
  { name: "Tomra Systems ASA", domain: "tomra.com", city: "Oslo", revenue: 390, employees: 5000, stage: "Won", founded: "1972-01" },
  { name: "Helgeland Kraft AS", domain: "helgelandkraft.no", city: "Mosjøen", revenue: 88, employees: 240, stage: "Lead", founded: "1964-08" },
  { name: "Ødegård & Sønner Bygg AS", domain: "odegard.no", city: "Hamar", revenue: 103.5, employees: 42, stage: "Qualified", founded: "1997-04" },
  { name: "Ålesund Fiskeriutstyr AS", domain: "alesund-fisk.no", city: "Ålesund", revenue: 20.1, employees: 18, stage: "Lead", founded: "1988-11" },
  { name: "Kristiansand Byggtjenester AS", domain: "kristiansand-bygg.no", city: "Kristiansand", revenue: 54.8, employees: 31, stage: "Demo", founded: "2001-09" },
  { name: "Drammen Havnelager AS", domain: "drammen-havn.no", city: "Drammen", revenue: 66, employees: 22, stage: "Churned", founded: "1978-06", active: false },
  { name: "Trondheim Programvare AS", domain: "trondheim-programvare.no", city: "Trondheim", revenue: 112, employees: 64, stage: "Negotiation", founded: "2010-02" },
  { name: "Bergen Frisørsalong AS", domain: "bergen-frisor.no", city: "Bergen", revenue: 8.2, employees: 6, stage: "Lead", founded: "2019-08", owner: null },
  { name: "Stavanger Ventilasjon AS", domain: "stavanger-vent.no", city: "Stavanger", revenue: 47, employees: 19, stage: "Demo", founded: "2005-12" },
  { name: "Tromsø Tannklinikk AS", domain: "tromso-tann.no", city: "Tromsø", revenue: 15, employees: 11, stage: "Qualified", founded: "1994-03" },
]

export function makeCompanies(): Company[] {
  return seeds.map((seed, i) => ({
    id: `c${i + 1}`,
    name: seed.name,
    domain: seed.domain,
    city: seed.city,
    owner: seed.owner === undefined ? owners[i % owners.length]! : seed.owner,
    stage: seed.stage,
    revenue: seed.revenue,
    employees: seed.employees,
    founded: seed.founded,
    active: seed.active !== false,
  }))
}

const cityValues = [...new Set(seeds.map((seed) => seed.city))].sort((a, b) =>
  a.localeCompare(b, "nb")
)

/** What the agent is told about this demo table. */
export const demoColumns: AgentColumn[] = [
  {
    id: "name",
    header: "Company",
    type: "text",
    aliases: ["navn", "company", "selskap", "firma"],
  },
  {
    id: "domain",
    header: "Domain",
    type: "domain",
    aliases: ["domene", "website", "nettside"],
  },
  {
    id: "city",
    header: "City",
    type: "text",
    aliases: ["kommune", "by", "location", "sted"],
    values: cityValues,
  },
  {
    id: "owner",
    header: "Owner",
    type: "person",
    aliases: ["eier"],
    values: owners,
  },
  {
    id: "stage",
    header: "Stage",
    type: "tag",
    aliases: ["fase", "status"],
    values: stages.map((stage) => stage.value),
  },
  {
    id: "revenue",
    header: "Revenue",
    type: "currency",
    aliases: ["omsetning", "arr", "turnover"],
  },
  {
    id: "employees",
    header: "Employees",
    type: "number",
    aliases: ["ansatte", "headcount"],
  },
  {
    id: "founded",
    header: "Founded",
    type: "date",
    aliases: ["stiftet", "founded"],
  },
  {
    id: "active",
    header: "Active",
    type: "boolean",
    aliases: ["aktiv"],
  },
]
