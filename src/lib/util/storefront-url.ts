// Keep routing deterministic. Explicit country URLs are never changed by geolocation.
export const DEFAULT_COUNTRY = (process.env.NEXT_PUBLIC_DEFAULT_REGION || "in").toLowerCase()

export function localizeHref(href: string | null | undefined, country = DEFAULT_COUNTRY): string {
  if (!href || typeof href !== "string" || /(?:^|\/)undefined(?:\/|$|[?#])/.test(href) || href === "undefined") return "#"
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) return href
  const rawPath = href.startsWith("/") ? href : `/${href}`
  const path = repairMalformedPath(rawPath) || rawPath
  // Existing country prefixes must not be added a second time.
  if (/^\/[a-z]{2}(?:\/|$|[?#])/i.test(path)) return path
  const safeCountry = /^[a-z]{2}$/i.test(country) ? country.toLowerCase() : DEFAULT_COUNTRY
  return `/${safeCountry}${path === "/" ? "" : path}`
}

export function isUtilityPath(path: string): boolean {
  return /^\/[a-z]{2}\/(?:reviews|account|accounts|auth|cart|checkout|order|forgot-password|reset-password|search)(?:\/|$)/i.test(path)
}

// Only repair the known concatenation bug; unrelated invalid paths should stay 404s.
export function repairMalformedPath(path: string): string | null {
  return /^\/[a-z]{2}undefined(?:\/|$)/i.test(path)
    ? path.replace(/^(\/[a-z]{2})undefined/i, "$1")
    : null
}
