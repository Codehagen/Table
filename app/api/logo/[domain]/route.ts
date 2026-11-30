// Company logo from a domain, like Twenty's icon service.
// Fetches the favicon on the server, so the browser never sends domains to a
// third party, and caches the response. An unknown domain gives 204 with no
// content: <img> then fires onError and the client shows a neutral tile with
// the initial (components/records/company-logo.tsx). 204 instead of 404 keeps
// the console free of "Failed to load resource" for every company without a logo.

const DOMAIN =
  /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

export async function GET(
  _req: Request,
  ctx: RouteContext<"/api/logo/[domain]">
) {
  const domain = decodeURIComponent((await ctx.params).domain).toLowerCase()
  if (!DOMAIN.test(domain))
    return new Response("Invalid domain", { status: 400 })

  // DuckDuckGo first, Google's favicon service if it has nothing. The CDN
  // caches the result (Cache-Control below), so the fetches themselves skip
  // Next's data cache: a failed lookup must not be kept for a week.
  const res = await firstOk([
    `https://icons.duckduckgo.com/ip3/${domain}.ico`,
    `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
  ])

  if (!res?.ok) {
    // Short cache: a slow or failed lookup is often temporary, and a day-long
    // cached miss would leave the company without a logo until tomorrow.
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "public, max-age=600, s-maxage=600" },
    })
  }

  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "image/x-icon",
      // s-maxage: Vercel's CDN answers for all users, so each logo runs the
      // function once a week instead of once per browser.
      "Cache-Control":
        "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400",
    },
  })
}

async function firstOk(urls: string[]) {
  for (const url of urls) {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    }).catch(() => null)
    if (res?.ok) return res
  }
  return null
}
