import type { Metadata, Viewport } from "next"
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

const description =
  "The enrichment table from Signalt, open sourced. A spreadsheet you run: pick a column, press play, and every row gets enriched while you watch."

export const metadata: Metadata = {
  metadataBase: new URL("https://signalt-table.vercel.app"),
  title: { default: "Signalt table", template: "%s · Signalt table" },
  description,
  openGraph: {
    title: "Signalt table, open source",
    description,
    siteName: "Signalt table",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Signalt table, open source", description },
}

// theme-color matches the demo bar at the top (showcase.css: --sc-bg, light and dark).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3f0" },
    { media: "(prefers-color-scheme: dark)", color: "#151513" },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`antialiased font-sans ${fontMono.variable} ${inter.variable}`}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
