# GA4 purchase on order confirmation

The existing Google tag sends `purchase` to `G-2XT3X045KM` when a customer reaches
the order confirmation screen. This is mounted alongside Meta Purchase but does
not depend on the Meta relay secret, dataset, queue or availability.

As requested, this measures order placement, including COD; it is not a record of
COD cash collection. Orders whose confirmation screen is never visited will not
be reported by this browser integration. Cancellation/refund reporting is not
part of this change.

Only a server-retrieved, non-canceled order created within the last 24 hours is
eligible. Historical confirmation pages are excluded to avoid backfilling old
orders. Missing/invalid item financial data suppresses the event rather than
inventing revenue. Order-level `tax` and `shipping` are optional in GA4: when
unavailable, omit that parameter and still report the valid purchase. Known free
shipping is reported as zero. No customer email, phone or address is sent.

`transaction_id` is the full stable Medusa order ID. Item prices use discounted
line totals minus line tax, divided by quantity. GA4 `value` is the sum of those
item prices times quantities. Tax and net shipping are separate parameters, per
Google's specification: https://developers.google.com/analytics/devguides/collection/ga4/reference/events#purchase
Medusa v2 amounts are already in major currency units and are not divided by 100.

The Google queue/config bootstrap runs before hydration. The external tag still
loads after hydration. Its `onReady` handler enables purchase dispatch and
notifies the confirmation component; a defined bootstrap `gtag` function alone
is no longer treated as a loaded Google runtime. The component retries for 30
seconds and also listens for later script-ready and cookie-consent events.

An in-memory guard covers repeated effects. A localStorage receipt is written
only from Google's `event_callback`, after event processing, and suppresses
refresh/revisit sends. The callback is **not** an acknowledgement that the event
reached GA4: network failures or blockers can still interfere. A blocked loader
cannot create a new receipt. A reload before processing may resend the same
transaction ID; GA4 uses that stable ID for purchase deduplication. Existing
receipts from the previous implementation remain respected.

The existing explicit cookie decline and unavailable-storage checks are
preserved. Query strings are excluded from the purchase `page_location`.

```text
Server-retrieved order -> validate item totals -> render confirmation
  -> wait for Google library + check consent -> purchase command
  -> processing callback -> local duplicate-prevention receipt
```

## Google guide mapping

| Parameter/step | Implementation |
| --- | --- |
| Event name | `purchase` on confirmed order page |
| Destination | Existing `G-2XT3X045KM` stream; no additional GTM purchase tag |
| `transaction_id` | Stable Medusa order ID, never an empty string or a fixed example value |
| `currency` | Uppercase order currency, such as `INR` |
| `value` | Sum of discounted item `price × quantity`, excluding shipping and tax |
| `items` | Variant/product/line identifier, item name, quantity and discounted net unit price |
| `tax`, `shipping` | Actual order tax and net shipping when known; optional fields do not gate the whole event |
| Initialisation | Queue/config before hydration; purchase waits for external library readiness |
| DebugView | Opt in with `?ga_debug=1`; adds Google's `debug_mode: true` to config |

The confirmation-order request explicitly selects currency, creation time,
status, order tax/shipping and item totals/tax fields. If item data or essential
order fields are invalid, the frontend server logs `GA4 purchase omitted:
invalid order data` with only the order ID and a reason (`invalid-order` or
`invalid-items`). Expected canceled/historical exclusions are not warnings.

## Verification after deployment

1. Connect Google Tag Assistant to the production storefront to enable debug
   inspection, or open `/in?ga_debug=1` with a full page load before checkout.
   Debugging is opt-in; normal shoppers do not get `debug_mode: true`.
   Use a real new order and reach its confirmation screen; do not send synthetic
   `purchase` examples into the live property.
2. In GA4 DebugView, verify `purchase` has the full order ID, uppercase currency,
   correct item IDs, quantities, discounted net prices, tax and shipping.
3. Refresh the confirmation page and verify no second purchase request is queued.
4. Check the existing imported GA4 Purchase conversion in Google Ads later.
   Google Ads attribution requires an eligible ad interaction; an ordinary test
   order is not guaranteed to appear as an attributed Ads conversion.

No new GTM container, Vercel variable, backend deployment or database migration is
required. Do not additionally configure GTM to send the same purchase.

If a missing order already has a receipt written by the older implementation,
the browser will still suppress a resend. Inspect that order's specific
`jardinBotanica_ga_purchase_<order-id>` entry when diagnosing; do not clear all
site storage or replay unrelated/historical purchases. The initial 24-hour
eligibility window remains in place.

Local regression suites (mock Google runtime, no live analytics requests):

```sh
node --test scripts/google-purchase.test.cjs scripts/google-tracking.test.cjs scripts/meta-tracking.test.cjs
```

Verified locally on 8 December 2026: 49 tracking tests pass, the production build
passes, and production HTML includes the before-hydration bootstrap and DebugView
configuration. The installed Medusa query parser preserves the explicitly
requested analytics fields. Full TypeScript checking still has the repository's
existing 97 diagnostics; no errors were reported in the changed tracking files.
Actual receipt by the production GA4 property still needs the real-order
DebugView check after deployment.

References: [Google purchase setup](https://developers.google.com/analytics/devguides/collection/ga4/set-up-ecommerce), [purchase parameters](https://developers.google.com/analytics/devguides/collection/ga4/reference/events#purchase), [event callback](https://developers.google.com/tag-platform/gtagjs/reference/parameters).
