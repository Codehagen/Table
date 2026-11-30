/*
 * Model-free interpreter for "Describe the companies you're looking for" in company search.
 * Turns a sentence into CompanyFilters with fixed rules: counties and municipalities,
 * industry words, employees, revenue, growth, profitability, founded, legal form,
 * signals and contact data. What it does not understand comes back as `ignored`,
 * so the user sees it. Pure function, used by the server.
 *
 * Later a language model can take what this one can't; it must return the same
 * Interpretation format, and the result goes through parseFilters either way.
 * The word lists below match Norwegian input on purpose.
 */

import {
  emptyFilters,
  employeeBuckets,
  type CompanyFilters,
  type SignalKind,
} from "./filters"
import { fylker } from "./geo"

export type Interpretation = {
  filters: CompanyFilters
  /** Words and phrases that were used, in the order they appeared. */
  understood: string[]
  /** What was left over and not understood. Empty when everything was used. */
  ignored: string
}

/* ───────────── word lists ───────────── */

/** Words (or word starts) → NACE divisions (two digits). */
const industries: [RegExp, string[]][] = [
  [
    /^(it|programvare|software|saas|systemutvikl|apputvikl|webutvikl|utviklingsselskap|tech|teknologiselskap)/,
    ["62"],
  ],
  [/^(datatjenest|hosting|datasenter)/, ["63"]],
  [/^(konsulent|rådgiv|management)/, ["70"]],
  [/^(regnskap|revisj|revisor|advokat|juridisk|jurist)/, ["69"]],
  [/^(arkitekt|ingeniør|teknisk.konsulent)/, ["71"]],
  [/^(bygg|byggefirma|entreprenør|snekker|tømrer|håndverk)/, ["41", "43"]],
  [/^(anlegg|grunnarbeid|graving|maskinentreprenør)/, ["42", "43"]],
  [/^(elektriker|elektro|rørlegger|vvs|maler|blikkenslager|murer)/, ["43"]],
  [/^(eiendom|utleie.av.eiendom)/, ["68"]],
  [/^(transport|logistikk|frakt|lastebil|budbil|spedisjon)/, ["49", "52"]],
  [/^(rederi|sjøfart|shipping)/, ["50"]],
  [/^(restaurant|kafé|kafe|servering|catering|bar)$/, ["56"]],
  [/^(hotell|overnatting|camping)/, ["55"]],
  [/^(butikk|detaljhandel|nettbutikk|netthandel|ehandel|e-handel)/, ["47"]],
  [/^(engros|grossist|agentur)/, ["46"]],
  [/^(bilverksted|bilforhandler|bilhandel)/, ["45"]],
  [/^(fiske|havbruk|oppdrett|akvakultur|sjømat)/, ["03"]],
  [/^(landbruk|jordbruk|gårdsbruk)/, ["01"]],
  [/^(skogbruk)/, ["02"]],
  [/^(reklame|markedsføring|reklamebyrå|byrå|kommunikasjonsbyrå)/, ["73"]],
  [/^(design|foto|fotograf)/, ["74"]],
  [/^(forskning)/, ["72"]],
  [/^(bemanning|rekruttering|vikarbyrå)/, ["78"]],
  [/^(reisebyrå|reiseliv)/, ["79"]],
  [/^(vakt|sikkerhetsselskap)/, ["80"]],
  [/^(renhold|vaskeri|vaktmester|eiendomsdrift)/, ["81"]],
  [/^(skole|undervisning|kurs|opplæring)/, ["85"]],
  [/^(helse|lege|tannlege|klinikk|fysioterap)/, ["86"]],
  [/^(omsorg|barnehage)/, ["87", "88"]],
  [/^(bank|finans|holding|investeringsselskap)/, ["64"]],
  [/^(forsikring)/, ["65"]],
  [/^(forlag|media|avis)/, ["58"]],
  [/^(telekom|teleselskap)/, ["61"]],
  [/^(kraft|energi|strøm)/, ["35"]],
  [/^(avfall|gjenvinning)/, ["38"]],
  [/^(trening|treningssenter|sport|idrett)/, ["93"]],
  [/^(frisør|velvære|skjønnhet)/, ["96"]],
  [/^(næringsmiddel|matprodusent|bakeri)/, ["10"]],
  [/^(industri|produksjonsbedrift)/, ["25", "28"]],
]

/** Regions → counties. */
const regions: [RegExp, string[]][] = [
  [/nord-?norge|nordnorge|nord i landet/, ["Nordland", "Troms", "Finnmark"]],
  [/vestlandet/, ["Rogaland", "Vestland", "Møre og Romsdal"]],
  [/sørlandet/, ["Agder"]],
  [/midt-?norge/, ["Trøndelag", "Møre og Romsdal"]],
  [
    /østlandet/,
    [
      "Oslo",
      "Akershus",
      "Østfold",
      "Buskerud",
      "Vestfold",
      "Telemark",
      "Innlandet",
    ],
  ],
]

const signals: [RegExp, SignalKind][] = [
  [/ny(e)? (daglig )?leder|byttet (daglig )?leder|lederskifte/, "new_ceo"],
  [
    /kapitalforhøyelse|emisjon|hentet (penger|kapital)|funding/,
    "capital_increase",
  ],
  [
    /lyser ut|ansetter|rekrutterer|stillingsannonse|ledige stillinger/,
    "hiring",
  ],
  [/nytt årsregnskap|levert regnskap/, "annual_accounts"],
]

const forms: [RegExp, string][] = [
  [/\basa\b/, "ASA"],
  [/\bas\b|aksjeselskap/, "AS"],
  [/\benk\b|enkeltpersonforetak/, "ENK"],
  [/\bnuf\b/, "NUF"],
  [/\bsa\b|samvirke/, "SA"],
  [/\bstiftelse/, "STI"],
]

/** Words that mean nothing alone and should not be reported as "not understood". */
const filler = new Set(
  `selskap selskaper bedrift bedrifter firma firmaer foretak virksomhet virksomheter
  i på med som har og eller en et ei de det der finn vis gi meg alle noen litt
  ca omtrent rundt cirka fra til av for innen innenfor område området fylke fylket
  kommune kommunen region regionen landet norge hele bransjen bransje som jobber
  fått får hatt nylig gjerne helst ønsker leter etter
  holder driver er vært mellom over under minst maks mer enn færre siste`.split(
    /\s+/
  )
)

/* ───────────── places ───────────── */

/**
 * Municipality names that are also common words. They, and every name of four
 * letters or fewer, need "i/på/fra/og/eller" in front.
 */
const commonWords = new Set([
  "time",
  "lier",
  "sola",
  "sula",
  "hole",
  "lund",
  "gran",
  "grane",
  "leka",
  "sande",
  "vega",
  "moss",
  "rana",
  "kinn",
  "vang",
  "lesja",
  "dovre",
  "vinje",
  "etne",
  "bø",
  "sel",
  "hol",
  "ål",
  "lom",
  "hå",
  "ås",
  "vik",
  "nes",
  "os",
  "fedje",
  "giske",
  "smøla",
  "aure",
  "frosta",
  "verdal",
  "flå",
  "rauma",
  "bremanger",
  "tana",
  "evenes",
  "lebesby",
  "loppa",
  "hasvik",
  "vardø",
])

type Place = {
  /** The name as written, lowercase and without "(county)". */
  key: string
  label: string
  /** The names in geo.ts: one, or two for Herøy and Våler. */
  names: string[]
  fylke: boolean
  common: boolean
}

const places: Place[] = (() => {
  const byKey = new Map<string, Place>()
  for (const x of fylker)
    byKey.set(x.navn.toLowerCase(), {
      key: x.navn.toLowerCase(),
      label: x.navn,
      names: [x.navn],
      fylke: true,
      common: false,
    })
  for (const x of fylker)
    for (const [k] of x.kommuner) {
      const base = k.replace(/\s*\(.*\)$/, "")
      const key = base.toLowerCase()
      const seen = byKey.get(key)
      if (seen?.fylke) continue // Oslo is both a county and a municipality.
      if (seen) seen.names.push(k)
      else
        byKey.set(key, {
          key,
          label: base,
          names: [k],
          fylke: false,
          common: key.length <= 4 || commonWords.has(key),
        })
    }
  return [...byKey.values()].sort((a, b) => b.key.length - a.key.length)
})()

/* ───────────── helpers ───────────── */

const num = (s: string) => Number(s.replace(/\s/g, "").replace(",", "."))
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const uniq = <T>(list: T[]) => [...new Set(list)]

/** Employee range → buckets when the bounds line up, otherwise a custom range. */
function employees(f: CompanyFilters, min: number | null, max: number | null) {
  const picked = employeeBuckets.filter(
    (b) =>
      (min === null || b.min >= min) &&
      (max === null || (b.max !== null && b.max <= max))
  )
  const lo = picked[0]?.min ?? null
  const hi = picked.at(-1)?.max ?? null
  const exact =
    picked.length > 0 &&
    (min === null ? lo === 0 || lo === 1 : lo === min) &&
    (max === null ? hi === null : hi === max)
  if (exact) f.ansatte = picked.map((b) => b.id)
  else {
    f.ansatteMin = min
    f.ansatteMax = max
  }
}

/* ───────────── the interpreter ───────────── */

export function interpret(text: string, now = new Date()): Interpretation {
  const f: CompanyFilters = { ...emptyFilters }
  const understood: string[] = []
  // Working copy: everything used is replaced with a space, so the rest is left.
  let rest = ` ${text.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ")} `
  const take = (re: RegExp, label?: (m: RegExpMatchArray) => string) => {
    const out: RegExpMatchArray[] = []
    rest = rest.replace(
      new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`),
      (...args) => {
        const m = args.slice(0, -2) as unknown as RegExpMatchArray
        out.push(m)
        if (label) understood.push(label(m))
        return " "
      }
    )
    return out
  }
  const year = now.getFullYear()

  // Revenue: "over 20 mnok", "mellom 10 og 50 millioner", "1 mrd".
  const unit = String.raw`(mrd|milliard(?:er)?|mnok|mill(?:ioner|\.)?|mln|m)\b(?:\s*kr(?:oner)?)?`
  const amount = String.raw`(\d+(?:[.,]\d+)?)`
  const mnok = (v: string, u: string) =>
    num(v) * (/^m(rd|illiard)/.test(u) ? 1000 : 1)
  take(
    new RegExp(
      String.raw`(?:omsetning\s*(?:på\s*)?)?(?:mellom|fra)\s*${amount}\s*(?:og|til|-)\s*${amount}\s*${unit}`
    ),
    (m) => {
      f.omsetningMin = mnok(m[1]!, m[3]!)
      f.omsetningMax = mnok(m[2]!, m[3]!)
      return `revenue ${f.omsetningMin}–${f.omsetningMax} MNOK`
    }
  )
  take(
    new RegExp(
      String.raw`(?:omsetning\s*(?:på\s*)?)?(over|mer enn|minst|under|mindre enn|maks)\s*${amount}\s*${unit}(?:\s*i\s*omsetning)?`
    ),
    (m) => {
      const v = mnok(m[2]!, m[3]!)
      const over = /over|mer|minst/.test(m[1]!)
      if (over) f.omsetningMin = v
      else f.omsetningMax = v
      return `revenue ${over ? "over" : "under"} ${v} MNOK`
    }
  )

  // Employees: "10-50 ansatte", "over 20 ansatte", "50+ ansatte".
  take(/(\d+)\s*(?:-|til)\s*(\d+)\s*ansatte/, (m) => {
    employees(f, num(m[1]!), num(m[2]!))
    return `${m[1]}–${m[2]} employees`
  })
  take(
    /(over|mer enn|minst|flere enn)\s*(\d+)\s*ansatte|(\d+)\s*\+\s*ansatte/,
    (m) => {
      const v = num(m[2] ?? m[3]!)
      // "Over 50" in practice means from 50, so the buckets line up.
      employees(f, v, null)
      return `over ${v} employees`
    }
  )
  take(/(under|færre enn|maks|opptil)\s*(\d+)\s*ansatte/, (m) => {
    const v = num(m[2]!)
    employees(f, 1, /under|færre/.test(m[1]!) ? v - 1 : v)
    return `under ${v} employees`
  })
  take(
    /\b(små|mindre|mellomstore|store|større)\s+(?:bedrifter|selskaper|selskap|firma(?:er)?|foretak|virksomheter|aktører)\b/,
    (m) => {
      const size = m[1]!
      if (/^(små|mindre)$/.test(size)) {
        employees(f, 1, 49)
        return "small companies"
      }
      if (size === "mellomstore") {
        employees(f, 50, 249)
        return "mid-size companies"
      }
      employees(f, 250, null)
      return "large companies"
    }
  )
  // A single number: the bucket it falls in ("5 ansatte" → 5–9).
  take(/(?:med|har|på|rundt|ca\.?|omtrent|cirka)?\s*(\d+)\s*ansatte/, (m) => {
    const v = num(m[1]!)
    const b = employeeBuckets.find(
      (x) => v >= x.min && (x.max === null || v <= x.max)
    )
    if (b) f.ansatte = uniq([...f.ansatte, b.id])
    return `about ${v} employees`
  })
  take(/\b(med ansatte|har ansatte)\b/, () => {
    employees(f, 1, null)
    return "has employees"
  })

  // Growth and profitability.
  take(
    /(?:vekst|vokst|voksende)\s*(?:på\s*)?(?:over|mer enn|minst)\s*(\d+(?:[.,]\d+)?)\s*(?:%|prosent)/,
    (m) => {
      f.vekstMin = num(m[1]!)
      return `growth over ${m[1]}%`
    }
  )
  take(
    /\b(?:som (?:har )?vokst|i vekst|voksende|vekstselskap(?:er)?|med vekst)\b/,
    () => {
      f.vekstMin ??= 0
      return "growing"
    }
  )
  take(
    /\b(lønnsom(?:me)?|overskudd|positivt? (?:drifts)?resultat|tjener penger)\b/,
    () => {
      f.lonnsom = true
      return "profitable"
    }
  )
  take(/\b(positiv egenkapital|solide?)\b/, () => {
    f.positivEgenkapital = true
    return "positive equity"
  })

  // Founded.
  take(/(?:stiftet|startet|etablert)\s*(?:etter|fra|siden)\s*(\d{4})/, (m) => {
    f.stiftetFra = num(m[1]!)
    return `founded from ${m[1]}`
  })
  take(/(?:stiftet|startet|etablert)\s*(?:før)\s*(\d{4})/, (m) => {
    f.stiftetTil = num(m[1]!) - 1
    return `founded before ${m[1]}`
  })
  take(/(?:stiftet|startet|etablert)\s*(?:i)\s*(\d{4})/, (m) => {
    f.stiftetFra = f.stiftetTil = num(m[1]!)
    return `founded in ${m[1]}`
  })
  take(
    /(?:stiftet|startet|etablert)\s*(?:de\s*)?siste\s*(\d+)\s*år(?:ene)?/,
    (m) => {
      f.stiftetFra = year - num(m[1]!)
      return `founded in the last ${m[1]} years`
    }
  )
  take(
    /\b(nystartede?|oppstartsselskap(?:er)?|startups?|unge selskaper)\b/,
    () => {
      f.stiftetFra = year - 3
      return "startups"
    }
  )

  // Signals and the period they cover.
  for (const [re, kind] of signals)
    take(re, () => {
      f.signal = uniq([...f.signal, kind])
      return kind === "new_ceo"
        ? "new CEO"
        : kind === "capital_increase"
          ? "capital increase"
          : kind === "hiring"
            ? "hiring"
            : "new annual accounts"
    })
  take(
    /siste\s*(30 dager|måned(?:en)?|3 måneder|kvartal(?:et)?|år(?:et)?|12 måneder)/,
    (m) => {
      const p = m[1]!
      f.signalDager = /^3 m|kvartal/.test(p)
        ? 90
        : /^30|^måned/.test(p)
          ? 30
          : 365
      return f.signalDager === 90
        ? "last 3 months"
        : f.signalDager === 30
          ? "last 30 days"
          : "last 12 months"
    }
  )

  // Contact data, exclusions and inactive companies.
  take(/\b(?:med|har|og) (?:egen )?(nettside|hjemmeside|domene)\b/, () => {
    f.har = uniq([...f.har, "nettside"])
    return "has website"
  })
  take(/\b(?:med|har|og) (telefon(?:nummer)?)\b/, () => {
    f.har = uniq([...f.har, "telefon"])
    return "has phone"
  })
  take(
    /\b(som vi ikke har|ikke (?:allerede )?lagt til|nye for oss|bare nye)\b/,
    () => {
      f.bareNye = true
      return "new only"
    }
  )
  take(/\b((?:inkludert|med|også) (?:konkurs|avvikling|inaktive))\b/, () => {
    f.inaktive = true
    return "incl. liquidation and bankruptcy"
  })

  // Legal form.
  for (const [re, id] of forms)
    take(re, () => {
      f.form = uniq([...f.form, id])
      return id
    })

  // Place: "utenom/ikke i X" first, then regions, counties and municipalities
  // (longest name first, so "Indre Østfold" wins over "Østfold").
  for (const p of places)
    take(
      new RegExp(
        String.raw`(?:utenom|unntatt|ikke i|men ikke)\s+${escape(p.key)}(?![a-zæøå])`
      ),
      () => {
        // A county is excluded along with all its municipalities.
        const names = p.fylke
          ? (fylker
              .find((x) => x.navn === p.names[0])
              ?.kommuner.map(([k]) => k) ?? [])
          : p.names
        f.ikkeKommune = uniq([...f.ikkeKommune, ...names])
        return `excluding ${p.label}`
      }
    )
  for (const [re, list] of regions)
    take(re, (m) => {
      f.fylke = uniq([...f.fylke, ...list])
      return m[0].trim()
    })
  for (const p of places)
    take(
      new RegExp(
        // Names that are also common words ("time", "lier") only count after
        // "i", "på", "fra", "og", "eller" or a comma.
        (p.common
          ? String.raw`(?<=(?:^|\s)(?:i|på|fra|og|eller|nær)\s|,\s?)`
          : "") + String.raw`(?<![a-zæøå-])${escape(p.key)}(?![a-zæøå])`
      ),
      () => {
        if (p.fylke) f.fylke = uniq([...f.fylke, ...p.names])
        else f.kommune = uniq([...f.kommune, ...p.names])
        return p.label
      }
    )

  // Industries: word by word, last.
  const words = rest.split(/[^a-zæøå0-9]+/).filter(Boolean)
  const left: string[] = []
  for (const w of words) {
    const hit = industries.find(([re]) => re.test(w))
    if (hit) {
      f.bransje = uniq([...f.bransje, ...hit[1]])
      understood.push(w)
    } else if (!filler.has(w) && !/^\d+$/.test(w)) left.push(w)
  }

  // Nothing understood and only one or two words: a plain text search.
  if (!understood.length && left.length && left.length <= 2) {
    f.q = text.trim()
    return { filters: f, understood: [`search “${text.trim()}”`], ignored: "" }
  }
  return { filters: f, understood, ignored: left.join(" ") }
}
