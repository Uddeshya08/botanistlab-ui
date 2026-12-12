// No network requests: the actual bootstrap, payload and dispatch code run with a fake Google runtime.
const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const vm = require("node:vm")
const ts = require("typescript")

function load(file, globals = {}, imports = {}) {
  const exports = {}
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText
  vm.runInNewContext(code, { exports, URL, URLSearchParams, console,
    require: name => {
      if (!(name in imports)) throw Error(`Unexpected dependency ${name}`)
      return imports[name]
    }, ...globals })
  return exports
}

function order(overrides = {}) {
  return { id: "order_test", status: "pending", created_at: new Date().toISOString(), currency_code: "usd",
    tax_total: 4.90, shipping_total: 5.99, shipping_tax_total: 0,
    items: [{ id: "item_1", variant_id: "variant_1", product_title: "Example product", quantity: 3, total: 34.93, tax_total: 4.90 }],
    ...overrides }
}

function browser(search = "") {
  const receipts = new Map(), calls = [], listeners = new Map()
  const ctx = vm.createContext({ URLSearchParams, location: {
    search, origin: "https://www.jardinbotanica.com", pathname: "/in/order/order_test/confirmed",
  }, Event: class { constructor(type) { this.type = type } } })
  ctx.window = ctx
  ctx.dispatchEvent = event => { for (const fn of listeners.get(event.type) || []) fn() }
  ctx.addEventListener = (name, fn) => listeners.set(name, [...listeners.get(name) || [], fn])
  ctx.removeEventListener = (name, fn) => listeners.set(name, (listeners.get(name) || []).filter(f => f !== fn))
  const storage = { getItem: key => receipts.get(key), setItem: (key, value) => receipts.set(key, value) }
  const globals = { window: ctx, localStorage: storage }
  const ga = load("src/lib/util/google-purchase.ts", globals)
  const jsx = (type, props) => ({ type, props })
  const Analytics = load("src/app/components/GoogleAnalytics.tsx", { window: ctx, Event: ctx.Event }, {
    "react/jsx-runtime": { jsx, jsxs: jsx }, "next/script": { default: "Script" },
    "@lib/util/google-purchase": ga,
  }).default
  const loader = Analytics()
  const { GOOGLE_TAG_BOOTSTRAP } = load("src/lib/util/google-tag.ts", {}, { "./google-purchase": ga })
  vm.runInContext(GOOGLE_TAG_BOOTSTRAP, ctx)
  const ready = () => {
    // This stands in for Google's external script; no Google endpoint is contacted.
    ctx.gtag = (...args) => calls.push(args)
    loader.props.onReady()
  }
  return { ga, ctx, globals, receipts, calls, loader, ready, listeners }
}

test("purchase follows Google's example: transaction, currency, net value, items and separate tax/shipping", () => {
  const ga = load("src/lib/util/google-purchase.ts")
  const p = ga.buildGooglePurchase(order())
  assert.equal(p.transaction_id, "order_test")
  assert.equal(p.currency, "USD")
  assert.equal(p.value, 30.03)
  assert.equal(p.tax, 4.90)
  assert.equal(p.shipping, 5.99)
  assert(Math.abs(p.items[0].price - 10.01) < 1e-9)
  assert.equal(p.items[0].quantity, 3)
  assert.equal(p.items[0].item_id, "variant_1")
  assert.equal(p.email, undefined)
  assert.equal(p.shipping_address, undefined)
})

test("optional order-level tax/shipping gaps do not suppress a valid purchase or fabricate totals", () => {
  const ga = load("src/lib/util/google-purchase.ts")
  for (const overrides of [{ tax_total: null }, { shipping_total: undefined }, { shipping_tax_total: undefined }, { shipping_tax_total: 20 }]) {
    const p = ga.buildGooglePurchase(order(overrides))
    assert.equal(p.value, 30.03)
    if (overrides.tax_total === null) assert(!("tax" in p))
    else assert(!("shipping" in p))
  }
  assert.equal(ga.buildGooglePurchase(order({ shipping_total: 0, shipping_tax_total: undefined })).shipping, 0)
})

test("invalid item data has a diagnostic reason and cannot invent revenue", () => {
  const ga = load("src/lib/util/google-purchase.ts")
  const reasons = []
  assert.equal(ga.buildGooglePurchase(order({ items: [{ id: "item_1", quantity: 1, total: 100 }] }), reason => reasons.push(reason)), undefined)
  assert.deepEqual(reasons, ["invalid-items"])
  for (const overrides of [{ status: "canceled" }, { created_at: new Date(Date.now() - 2 * 86400000).toISOString() }]) {
    assert.equal(ga.buildGooglePurchase(order(overrides)), undefined)
  }
})

test("real bootstrap precedes hydration and blocked loader never produces a sent receipt", () => {
  const b = browser()
  assert.match(fs.readFileSync("src/app/layout.tsx", "utf8"), /<Script id="google-analytics-init" strategy="beforeInteractive">/)
  assert.equal(b.loader.props.strategy, "afterInteractive")
  assert.equal(b.ctx.dataLayer[1][0], "config")
  assert.equal(b.ctx.dataLayer[1][1], "G-2XT3X045KM")
  assert.equal(typeof b.ctx.gtag, "function")
  assert.equal(b.ctx.jardinBotanicaGoogleReady, false)
  assert.equal(b.ga.trackGooglePurchase(b.ga.buildGooglePurchase(order())), false)
  assert.equal(b.receipts.size, 0)
  assert.equal(b.ctx.dataLayer.length, 2, "No purchase is mistaken for a processed event")
})

test("loaded runtime receives purchase; receipt is persisted only after processing, with no query parameters", () => {
  const b = browser("?token=private&ga_debug=1")
  b.ready()
  const p = b.ga.buildGooglePurchase(order())
  assert.equal(b.ga.trackGooglePurchase(p), true)
  assert.equal(b.ga.trackGooglePurchase(p), true)
  assert.equal(b.calls.length, 1, "React replay does not queue a second purchase")
  const [command, name, data] = b.calls[0]
  assert.equal(command, "event")
  assert.equal(name, "purchase")
  assert.equal(data.send_to, "G-2XT3X045KM")
  assert.equal(data.transaction_id, "order_test")
  assert.equal(data.page_location, "https://www.jardinbotanica.com/in/order/order_test/confirmed")
  assert.equal(b.receipts.size, 0)
  data.event_callback()
  assert.equal(b.receipts.get("jardinBotanica_ga_purchase_order_test"), "1")
  const reloaded = load("src/lib/util/google-purchase.ts", b.globals)
  assert.equal(reloaded.trackGooglePurchase(p), true)
  assert.equal(b.calls.length, 1, "Processed receipt suppresses reloads")
})

test("unprocessed purchase can retry after reload, using the same transaction ID for GA4 deduplication", () => {
  const b = browser()
  b.ready()
  const p = b.ga.buildGooglePurchase(order())
  b.ga.trackGooglePurchase(p)
  assert.equal(b.receipts.size, 0)
  load("src/lib/util/google-purchase.ts", b.globals).trackGooglePurchase(p)
  assert.equal(b.calls.length, 2)
  assert.equal(b.calls[0][2].transaction_id, b.calls[1][2].transaction_id)
})

test("DebugView is opt-in and cookie rejection still suppresses purchase", () => {
  assert.equal(browser().ctx.dataLayer[1][2].debug_mode, undefined)
  const b = browser("?ga_debug=1")
  assert.equal(b.ctx.dataLayer[1][2].debug_mode, true)
  b.ready()
  b.receipts.set("jardinBotanica_cookieConsent", "declined")
  assert.equal(b.ga.trackGooglePurchase(b.ga.buildGooglePurchase(order())), false)
  assert.equal(b.calls.length, 0)
})

test("confirmation reacts to late Google script readiness even after the timed retries end", () => {
  const b = browser()
  let effect, timer, cleanup
  const Component = load("src/modules/order/components/google-purchase/index.tsx", {
    window: b.ctx, setTimeout: fn => { timer = fn; return 1 }, clearTimeout: () => { timer = undefined },
  }, { react: { useEffect: fn => { effect = fn } }, "@lib/util/google-purchase": b.ga }).default
  Component({ purchase: b.ga.buildGooglePurchase(order()) })
  cleanup = effect()
  while (timer) { const callback = timer; callback() }
  assert.equal(b.calls.length, 0)
  b.ready()
  assert.equal(b.calls.length, 1)
  cleanup()
  assert.equal(b.listeners.get("jardinBotanica:google-ready").length, 0)
  assert.equal(b.listeners.get("jardinBotanica:cookie-consent").length, 0)
})
