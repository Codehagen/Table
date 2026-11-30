/*
 * The industry codes (SN2007) at the level the user picks in company search:
 * section (A–S) and division (two digits). A filter on "43" matches every code
 * that starts with 43 (43.210, 43.221 …).
 */

export type NaceDivision = { code: string; label: string }
export type NaceSection = {
  code: string
  label: string
  divisions: NaceDivision[]
}

export const naceSections: NaceSection[] = [
  {
    code: "A",
    label: "Agriculture, forestry and fishing",
    divisions: [
      { code: "01", label: "Farming and hunting" },
      { code: "02", label: "Forestry" },
      { code: "03", label: "Fishing and aquaculture" },
    ],
  },
  {
    code: "B",
    label: "Mining and extraction",
    divisions: [
      { code: "06", label: "Crude oil and natural gas" },
      { code: "07", label: "Metal ore mining" },
      { code: "08", label: "Other mining and quarrying" },
      { code: "09", label: "Mining support services" },
    ],
  },
  {
    code: "C",
    label: "Manufacturing",
    divisions: [
      { code: "10", label: "Food products" },
      { code: "11", label: "Beverages" },
      { code: "13", label: "Textiles" },
      { code: "16", label: "Wood and wood products" },
      { code: "17", label: "Paper and paper products" },
      { code: "18", label: "Printing and reproduction" },
      { code: "20", label: "Chemicals and chemical products" },
      { code: "21", label: "Pharmaceuticals" },
      { code: "22", label: "Rubber and plastic products" },
      { code: "23", label: "Mineral products" },
      { code: "24", label: "Basic metals" },
      { code: "25", label: "Metal products" },
      { code: "26", label: "Electronics and optics" },
      { code: "27", label: "Electrical equipment" },
      { code: "28", label: "Machinery and equipment" },
      { code: "29", label: "Motor vehicles and trailers" },
      { code: "30", label: "Ships, boats and other transport" },
      { code: "31", label: "Furniture" },
      { code: "32", label: "Other manufacturing" },
      { code: "33", label: "Machinery repair and installation" },
    ],
  },
  {
    code: "D",
    label: "Power and energy",
    divisions: [{ code: "35", label: "Electricity, gas and heating" }],
  },
  {
    code: "E",
    label: "Water, sewage and waste",
    divisions: [
      { code: "36", label: "Water supply" },
      { code: "37", label: "Sewerage" },
      { code: "38", label: "Waste and recycling" },
      { code: "39", label: "Remediation" },
    ],
  },
  {
    code: "F",
    label: "Construction",
    divisions: [
      { code: "41", label: "Building construction" },
      { code: "42", label: "Civil engineering" },
      { code: "43", label: "Specialized construction" },
    ],
  },
  {
    code: "G",
    label: "Trade",
    divisions: [
      { code: "45", label: "Car sales and repair" },
      { code: "46", label: "Wholesale trade" },
      { code: "47", label: "Retail trade" },
    ],
  },
  {
    code: "H",
    label: "Transport and storage",
    divisions: [
      { code: "49", label: "Land transport" },
      { code: "50", label: "Water transport" },
      { code: "51", label: "Air transport" },
      { code: "52", label: "Warehousing and transport services" },
      { code: "53", label: "Postal and courier" },
    ],
  },
  {
    code: "I",
    label: "Accommodation and food",
    divisions: [
      { code: "55", label: "Accommodation" },
      { code: "56", label: "Food and beverage service" },
    ],
  },
  {
    code: "J",
    label: "Information and communication",
    divisions: [
      { code: "58", label: "Publishing" },
      { code: "59", label: "Film, TV and music" },
      { code: "60", label: "Radio and TV broadcasting" },
      { code: "61", label: "Telecommunications" },
      { code: "62", label: "IT and software" },
      { code: "63", label: "Information services" },
    ],
  },
  {
    code: "K",
    label: "Finance and insurance",
    divisions: [
      { code: "64", label: "Financing and holding companies" },
      { code: "65", label: "Insurance and pensions" },
      { code: "66", label: "Financial services" },
    ],
  },
  {
    code: "L",
    label: "Real estate",
    divisions: [{ code: "68", label: "Real estate activities" }],
  },
  {
    code: "M",
    label: "Professional, scientific and technical",
    divisions: [
      { code: "69", label: "Legal and accounting" },
      { code: "70", label: "Head offices and consulting" },
      { code: "71", label: "Architects and engineers" },
      { code: "72", label: "Research and development" },
      { code: "73", label: "Advertising and market research" },
      { code: "74", label: "Design, photo and other professional" },
      { code: "75", label: "Veterinary" },
    ],
  },
  {
    code: "N",
    label: "Business services",
    divisions: [
      { code: "77", label: "Rental and leasing" },
      { code: "78", label: "Staffing and recruitment" },
      { code: "79", label: "Travel agencies and tour operators" },
      { code: "80", label: "Security services" },
      { code: "81", label: "Cleaning and facility services" },
      { code: "82", label: "Office and other business support" },
    ],
  },
  {
    code: "P",
    label: "Education",
    divisions: [{ code: "85", label: "Education" }],
  },
  {
    code: "Q",
    label: "Health and social care",
    divisions: [
      { code: "86", label: "Health services" },
      { code: "87", label: "Residential care" },
      { code: "88", label: "Social work and childcare" },
    ],
  },
  {
    code: "R",
    label: "Arts, entertainment and recreation",
    divisions: [
      { code: "90", label: "Arts and entertainment" },
      { code: "91", label: "Libraries and museums" },
      { code: "93", label: "Sports and recreation" },
    ],
  },
  {
    code: "S",
    label: "Other services",
    divisions: [
      { code: "94", label: "Membership organizations" },
      { code: "95", label: "Repair of computers and household goods" },
      { code: "96", label: "Hairdressing, wellness and personal services" },
    ],
  },
]

export const naceDivisions: (NaceDivision & { section: string })[] =
  naceSections.flatMap((s) =>
    s.divisions.map((d) => ({ ...d, section: s.label }))
  )

const labelOf = new Map(naceDivisions.map((d) => [d.code, d.label]))

/** "43" → "Specialized construction". */
export const naceLabel = (code: string) => labelOf.get(code) ?? code
