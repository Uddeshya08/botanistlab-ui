import { getSEOBaseURL } from "@lib/util/env"
import type { Metadata } from "next"
import Script from "next/script"
import { GOOGLE_TAG_BOOTSTRAP } from "@lib/util/google-tag"
import JsonLd from "@modules/common/components/json-ld"
import GoogleAnalytics from "./components/GoogleAnalytics"
import MicrosoftClarity from "./components/MicrosoftClarity"
import MetaPixel from "./components/MetaPixel"
import { Toaster } from "./components/ui/sonner"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getSEOBaseURL()),
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/favicon-256.png", type: "image/png", sizes: "256x256" },
    ],
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light" className="overflow-x-hidden">
      <body className="overflow-x-hidden">
        <Script id="google-analytics-init" strategy="beforeInteractive">{GOOGLE_TAG_BOOTSTRAP}</Script>
        <JsonLd data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "OnlineStore", "@id": `${getSEOBaseURL()}/#organization`, name: "Jardin Botanica", url: getSEOBaseURL(),
              description: "Jardin Botanica is a personal care and home fragrance brand creating botanical body and hand care, scented candles and home fragrances.",
              sameAs: ["https://www.instagram.com/jardinbotanica/", "https://www.facebook.com/jardinbotanica/"] },
            { "@type": "WebSite", "@id": `${getSEOBaseURL()}/#website`, name: "Jardin Botanica", url: getSEOBaseURL(),
              publisher: { "@id": `${getSEOBaseURL()}/#organization` } },
          ],
        }} />
        <GoogleAnalytics />
        <MicrosoftClarity />
        <MetaPixel />
        <main className="relative">{props.children}</main>
        <Toaster />
      </body>
    </html>
  )
}
