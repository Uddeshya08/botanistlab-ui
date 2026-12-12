import type { HttpTypes } from "@medusajs/types"

export const GOOGLE_MEASUREMENT_ID = "G-2XT3X045KM"

export type GooglePurchase = {
  transaction_id: string
  currency: string
  value: number
  tax?: number
  shipping?: number
  items: { item_id: string; item_name: string; price: number; quantity: number }[]
}

function amount(value: unknown): number | undefined {
  if (value == null || value === "") return undefined
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

// Only the server-retrieved order is used; no customer identity is sent to GA4.
export type GooglePurchaseSkipReason = "invalid-order" | "canceled" | "historical" | "invalid-items"

export function buildGooglePurchase(order: HttpTypes.StoreOrder, onSkip?: (reason: GooglePurchaseSkipReason) => void): GooglePurchase | undefined {
  const skip = (reason: GooglePurchaseSkipReason) => { onSkip?.(reason); return undefined }
  const currency = order.currency_code?.toUpperCase()
  const created = new Date(order.created_at).getTime()
  if (!order.id || !/^[A-Z]{3}$/.test(currency || "") || !Number.isFinite(created) || created > Date.now() + 60000) return skip("invalid-order")
  if (order.status === "canceled") return skip("canceled")
  if (Date.now() - created > 86400000) return skip("historical")
  if (!order.items?.length || order.items.length > 200) return skip("invalid-items")

  const items: GooglePurchase["items"] = []
  for (const item of order.items) {
    const total = amount(item.total), tax = amount(item.tax_total)
    const quantity = Number(item.quantity)
    if (!item.id || total == null || tax == null || tax > total ||
      !Number.isFinite(quantity) || quantity <= 0) return skip("invalid-items")
    // Medusa v2 totals are major currency units, already discounted and tax inclusive.
    items.push({ item_id: item.variant_id || item.product_id || item.id,
      item_name: item.product_title || item.title,
      price: (total - tax) / quantity, quantity })
  }
  const tax = amount(order.tax_total), shipping = amount(order.shipping_total)
  const shippingTax = amount(order.shipping_tax_total)
  // These order-level parameters are optional in GA4. Missing ones must not
  // suppress an otherwise valid purchase or be reported as invented zeroes.
  const netShipping = shipping === 0 ? 0
    : shipping != null && shippingTax != null && shippingTax <= shipping ? shipping - shippingTax : undefined
  return { transaction_id: order.id, currency: currency!,
    value: Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(6)),
    ...(tax != null ? { tax } : {}), ...(netShipping != null ? { shipping: netShipping } : {}), items }
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    jardinBotanicaGoogleReady?: boolean
  }
}

const sent = new Set<string>()

export function trackGooglePurchase(purchase: GooglePurchase): boolean {
  if (typeof window === "undefined") return false
  const key = `jardinBotanica_ga_purchase_${purchase.transaction_id}`
  try {
    if (localStorage.getItem("jardinBotanica_cookieConsent") === "declined") return false
    if (sent.has(key) || localStorage.getItem(key)) return true
  } catch { return false }
  // The bootstrap creates gtag before the external library loads. Its existence
  // alone does not mean Google can process this purchase yet.
  if (typeof window.gtag !== "function" || window.jardinBotanicaGoogleReady !== true) return false
  try {
    sent.add(key)
    window.gtag("event", "purchase", {
      ...purchase,
      send_to: GOOGLE_MEASUREMENT_ID,
      ...(window.location ? { page_location: window.location.origin + window.location.pathname } : {}),
      event_callback: () => {
        // Processing callback is not a delivery acknowledgement. In particular,
        // do not persist a receipt just because the bootstrap accepted a command.
        try { localStorage.setItem(key, "1") } catch { /* Memory and transaction_id still prevent duplicates. */ }
      },
      event_timeout: 2000,
    })
    return true
  } catch { sent.delete(key); return false }
}
