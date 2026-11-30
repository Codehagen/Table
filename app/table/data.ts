export type Company = {
  id: string
  name: string
  domain: string
  owner: string | null
  stage: string
  arr: number | null
  employees: number
  founded: string
  active: boolean
}

const names = [
  "Northwind", "Bluefin", "Halcyon", "Ridgeline", "Lumen", "Copperleaf", "Driftwood",
  "Fieldstone", "Kestrel", "Meridian", "Oakhaven", "Parallax", "Quarry", "Saltmarsh",
  "Tidewater", "Umber", "Vantage", "Willow", "Yarrow", "Zephyr", "Alder", "Brightline",
  "Cinder", "Dovetail", "Ember", "Foxglove", "Granite", "Harbor", "Ironwood", "Juniper",
]
const suffixes = ["Labs", "Systems", "Analytics", "Health", "Logistics", "Studio", "Energy", "Robotics"]
export const owners = ["Ava Larsen", "Noah Berg", "Mia Holm", "Liam Dahl", "Ella Strand"]
export const stages = [
  { value: "Lead", tone: "gray" },
  { value: "Qualified", tone: "blue" },
  { value: "Demo", tone: "violet" },
  { value: "Negotiation", tone: "amber" },
  { value: "Won", tone: "green" },
  { value: "Churned", tone: "teal" },
] as const

// Small deterministic PRNG, so server and client render the same rows.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export function makeCompanies(count = 240): Company[] {
  const r = rng(42)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  return Array.from({ length: count }, (_, i) => {
    const base = names[i % names.length]
    const suffix = suffixes[Math.floor(i / names.length) % suffixes.length]
    const name = `${base} ${suffix}`
    const y = 2008 + Math.floor(r() * 16)
    const m = String(1 + Math.floor(r() * 12)).padStart(2, "0")
    return {
      id: `c${i + 1}`,
      name,
      domain: `${base}${suffix}`.toLowerCase() + pick([".com", ".io", ".co", ".ai"]),
      owner: r() < 0.12 ? null : pick(owners),
      stage: pick(stages).value,
      arr: r() < 0.15 ? null : Math.round(r() * 480 + 20) * 1000,
      employees: Math.round(5 + r() * r() * 900),
      founded: `${y}-${m}`,
      active: r() > 0.2,
    }
  })
}
