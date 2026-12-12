import { GOOGLE_MEASUREMENT_ID } from "./google-purchase"

// Rendered by the root layout before hydration; the remote library loads later.
export const GOOGLE_TAG_BOOTSTRAP = `
  window.dataLayer = window.dataLayer || [];
  window.jardinBotanicaGoogleReady = window.jardinBotanicaGoogleReady || false;
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  var gaDebug = new URLSearchParams(window.location.search).get('ga_debug') === '1';
  gtag('config', '${GOOGLE_MEASUREMENT_ID}', gaDebug ? { debug_mode: true } : {});
`
