"use client"

import Script from "next/script"
import { GOOGLE_MEASUREMENT_ID as MEASUREMENT_ID } from "@lib/util/google-purchase"

export default function GoogleAnalytics() {
  return (
      <Script
        id="google-analytics-loader"
        src={`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`}
        strategy="afterInteractive"
        onReady={() => {
          window.jardinBotanicaGoogleReady = true
          window.dispatchEvent(new Event("jardinBotanica:google-ready"))
        }}
      />
  )
}
