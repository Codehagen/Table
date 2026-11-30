/*
 * The icons and colors a table can have, like in Notion. The keys are stored
 * in workbook.icon and workbook.color, so they must never be renamed. Not a
 * client module: the server uses the lists to accept only known values.
 */

import {
  Agreement01Icon,
  Award01Icon,
  Bookmark01Icon,
  Briefcase01Icon,
  Building03Icon,
  Calculator01Icon,
  Calendar03Icon,
  Call02Icon,
  Car01Icon,
  ChartLineData01Icon,
  Clock01Icon,
  CodeIcon,
  Coffee01Icon,
  ComputerIcon,
  Database01Icon,
  Diamond01Icon,
  Factory01Icon,
  Fire02Icon,
  Flag01Icon,
  Globe02Icon,
  Hospital01Icon,
  House01Icon,
  Idea01Icon,
  Leaf01Icon,
  Legal01Icon,
  Location01Icon,
  Mail01Icon,
  Medal01Icon,
  Megaphone01Icon,
  Money03Icon,
  Mortarboard01Icon,
  PaintBrush01Icon,
  PieChartIcon,
  Restaurant01Icon,
  Rocket01Icon,
  ShoppingCart01Icon,
  StarIcon,
  Store01Icon,
  Table01Icon,
  Tag01Icon,
  Target02Icon,
  Tree01Icon,
  UserGroupIcon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons"

type HugeIcon = typeof Table01Icon

/** Key, icon and search words (the first is the label). Order is the picker order. */
export const TABLE_ICONS: { key: string; icon: HugeIcon; words: string }[] = [
  { key: "tabell", icon: Table01Icon, words: "table spreadsheet list" },
  { key: "bygg", icon: Building03Icon, words: "building company office firm" },
  { key: "koffert", icon: Briefcase01Icon, words: "job business briefcase" },
  { key: "folk", icon: UserGroupIcon, words: "people persons team contacts" },
  { key: "epost", icon: Mail01Icon, words: "email mail inbox" },
  { key: "telefon", icon: Call02Icon, words: "phone call" },
  { key: "mal", icon: Target02Icon, words: "target audience goal" },
  { key: "rakett", icon: Rocket01Icon, words: "rocket launch growth" },
  { key: "butikk", icon: Store01Icon, words: "store shop retail" },
  { key: "fabrikk", icon: Factory01Icon, words: "factory industry manufacturing" },
  { key: "helse", icon: Hospital01Icon, words: "health hospital clinic" },
  { key: "hus", icon: House01Icon, words: "house property real-estate" },
  { key: "bil", icon: Car01Icon, words: "car transport" },
  { key: "mat", icon: Restaurant01Icon, words: "food restaurant catering" },
  { key: "kaffe", icon: Coffee01Icon, words: "coffee cafe" },
  {
    key: "handlevogn",
    icon: ShoppingCart01Icon,
    words: "cart e-commerce purchase",
  },
  { key: "penger", icon: Money03Icon, words: "money finance revenue" },
  { key: "graf", icon: ChartLineData01Icon, words: "chart growth analytics" },
  { key: "kake", icon: PieChartIcon, words: "pie share report" },
  { key: "kalkulator", icon: Calculator01Icon, words: "calculator accounting" },
  { key: "jus", icon: Legal01Icon, words: "legal lawyer law" },
  { key: "avtale", icon: Agreement01Icon, words: "agreement customer partner" },
  { key: "ide", icon: Idea01Icon, words: "idea lightbulb" },
  { key: "flagg", icon: Flag01Icon, words: "flag mark" },
  { key: "stjerne", icon: StarIcon, words: "star favorite" },
  { key: "bokmerke", icon: Bookmark01Icon, words: "bookmark saved" },
  { key: "merkelapp", icon: Tag01Icon, words: "tag label" },
  { key: "globus", icon: Globe02Icon, words: "world international export" },
  { key: "sted", icon: Location01Icon, words: "location map area" },
  { key: "kalender", icon: Calendar03Icon, words: "calendar event date" },
  { key: "klokke", icon: Clock01Icon, words: "clock time" },
  { key: "database", icon: Database01Icon, words: "database data" },
  { key: "kode", icon: CodeIcon, words: "code development dev" },
  { key: "datamaskin", icon: ComputerIcon, words: "computer it technology" },
  { key: "blad", icon: Leaf01Icon, words: "leaf environment green" },
  { key: "tre", icon: Tree01Icon, words: "tree forest" },
  { key: "ild", icon: Fire02Icon, words: "fire hot warm" },
  { key: "skole", icon: Mortarboard01Icon, words: "school education" },
  { key: "verktoy", icon: Wrench01Icon, words: "tools crafts construction" },
  { key: "pensel", icon: PaintBrush01Icon, words: "brush design paint" },
  { key: "megafon", icon: Megaphone01Icon, words: "marketing campaign megaphone" },
  { key: "pris", icon: Award01Icon, words: "award prize" },
  { key: "medalje", icon: Medal01Icon, words: "medal winner" },
  { key: "diamant", icon: Diamond01Icon, words: "diamond premium" },
]

const byKey = new Map(TABLE_ICONS.map((i) => [i.key, i.icon]))

/** A table's icon; unknown or empty gives the table icon. */
export function tableIcon(key: string | null | undefined): HugeIcon {
  return (key && byKey.get(key)) || Table01Icon
}

export const isTableIcon = (key: string) => byKey.has(key)

/**
 * The colors: the name shows in the picker, the value is stored. Orange is a
 * table color, not the accent: slightly muted, so it doesn't read as
 * "something is happening now". Hues from shell.css, so they follow light
 * and dark theme.
 */
export const TABLE_COLORS = [
  { label: "Gray", value: "var(--hue-gray)" },
  { label: "Blue", value: "var(--hue-blue)" },
  { label: "Purple", value: "var(--hue-violet)" },
  { label: "Teal", value: "var(--hue-teal)" },
  { label: "Green", value: "var(--hue-green)" },
  { label: "Yellow", value: "var(--hue-amber)" },
  { label: "Orange", value: "var(--hue-orange)" },
] as const

export const isTableColor = (v: string) =>
  TABLE_COLORS.some((c) => c.value === v)

/*
 * The icon a new table gets, from its name and the industry most of its
 * companies share, like when Claude picks an icon for a new project. First
 * matching rule wins; the name is checked before the industry. No match: the
 * table icon. The patterns match Norwegian names and industry codes.
 */
const GUESSES: [RegExp, string][] = [
  [/regnskap|bokforing|revisjon|revisor/, "kalkulator"],
  [/advokat|juridisk|\bjus\b/, "jus"],
  [/programmer|programvare|software|utvikler/, "kode"],
  [/\bit\b|it-|informasjonsteknologi|it-system|data/, "datamaskin"],
  [/kaffe|kafe/, "kaffe"],
  [/restaurant|servering|mat\b|catering/, "mat"],
  [/eiendom|bolig|utleie av egen/, "hus"],
  [/oppforing av bygning|bygg|entrepren|anlegg|grunnarbeid/, "bygg"],
  [
    /snekker|vvs|rorlegg|elektr|maler|reparasjon|verksted|installasjon/,
    "verktoy",
  ],
  [/holding|investering|finans|bank|kapital|forsikring/, "penger"],
  [/radgivning|konsulent/, "koffert"],
  [/transport|drosje|motorvogn|bil\b|biler|logistikk/, "bil"],
  [/helse|lege|tann|klinikk|sykehus|fysioterapi/, "helse"],
  [/reklame|markedsforing|kommunikasjon|kampanje/, "megafon"],
  [/netthandel|internetthandel|postordre|nettbutikk/, "handlevogn"],
  [/butikk|detaljhandel|engroshandel|handel/, "butikk"],
  [/skole|undervisning|barnehage|utdanning|kurs/, "skole"],
  [/skog|tommer/, "tre"],
  [/fiske|havbruk|oppdrett|landbruk|jordbruk|dyrking|gard/, "blad"],
  [/industri|produksjon|bearbeiding|fabrikk|metall/, "fabrikk"],
  [/arkitekt|design|frisor|skjonnhet/, "pensel"],
  [/rekruttering|bemanning|arbeidskraft|personal/, "folk"],
  [/messe|konferanse|arrangement/, "kalender"],
  [/energi|kraft|solcelle/, "ide"],
  [/nye as|nyetablert|oppstart|startup|vekst/, "rakett"],
  [/leads?\b|kunder|prospekt|malgruppe/, "mal"],
]

export function guessTableIcon(
  name: string,
  industry?: string | null
): string | null {
  for (const text of [name, industry ?? ""]) {
    const t = fold(text)
    if (!t) continue
    for (const [re, key] of GUESSES) if (re.test(t)) return key
  }
  return null
}

/** Lowercase, Norwegian letters as ae/o/a and no accents, so the rules match. */
export function fold(s: string) {
  return s
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
}
