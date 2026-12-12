import type { HttpTypes } from "@medusajs/types"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import { OrderConfirmationUI } from "@modules/order/components/order-confirmation-ui"
import { cookies as nextCookies } from "next/headers"
import { getOrderReference } from "@lib/util/order-reference"
import MetaPurchase from "@modules/order/components/meta-purchase"
import GooglePurchase from "@modules/order/components/google-purchase"
import { buildGooglePurchase } from "@lib/util/google-purchase"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
  customer: HttpTypes.StoreCustomer | null
}

export default async function OrderCompletedTemplate({
  order,
  customer,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()
  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"
  const orderNumber = getOrderReference(order)
  const purchase = buildGooglePurchase(order, (reason) => {
    if (reason !== "canceled" && reason !== "historical") {
      console.warn("GA4 purchase omitted: invalid order data", { order_id: order.id, reason })
    }
  })

  return (
    <div data-testid="order-complete-container">
      <MetaPurchase orderId={order.id} />
      <GooglePurchase purchase={purchase} />
      {isOnboarding && <OnboardingCta orderId={order.id} />}
      <OrderConfirmationUI
        orderNumber={orderNumber}
        isAuthenticated={!!customer}
        orderEmail={order.email ?? undefined}
      />
    </div>
  )
}
