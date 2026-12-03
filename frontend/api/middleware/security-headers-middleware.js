const helmet = require('helmet')
const googleDomains = require('./google-domains')

const sentrySecurityReportUri = (sentryDsn) => {
  const { host, pathname, protocol, username } = new URL(sentryDsn)
  return `${protocol}//${host}/api${pathname}/security/?sentry_key=${username}&sentry_environment=prod`
}

const productionAllowlistReportOnly = (sentryDsn) =>
  helmet.contentSecurityPolicy({
    directives: {
      baseUri: ["'self'"],
      connectSrc: [
        "'self'",
        'api.flagsmith.com', // Flagsmith API
        'edge.api.flagsmith.com', // Flagsmith SDK flag evaluation
        'events.api.flagsmith.com', // Flagsmith SDK custom events
        'realtime.flagsmith.com', // Flagsmith SDK realtime flag updates
        'api.github.com', // GitHub star count
        'api.eu.amplitude.com', // Amplitude product analytics
        'sr-client-cfg.eu.amplitude.com', // Amplitude session replay config
        'api-sr.eu.amplitude.com', // Amplitude session replay upload
        'diagnostics.prod.eu-central-1.amplitude.com', // Amplitude SDK diagnostics
        'o486744.ingest.sentry.io', // Sentry error reports
        'api.reo.dev', // Reo.dev visitor tracking
        'api-eu1.hubapi.com', // HubSpot forms and ads pixel API
        'api-eu1.hubspot.com', // HubSpot support chat
        'cta-eu1.hubspot.com', // HubSpot calls-to-action
        'flagsmith.chargebeestaticv2.com', // Chargebee.js static assets
        'www.google-analytics.com', // Google Analytics
        'analytics.google.com', // Google Analytics
        '*.analytics.google.com', // Google Analytics
        'www.google.com', // Google Ads conversions
        'stats.g.doubleclick.net', // Google Analytics ad audiences
        'ad.doubleclick.net', // Google Ads conversions
        'px.ads.linkedin.com', // LinkedIn Insight Tag
      ],
      defaultSrc: ["'self'"],
      frameAncestors: ["'none'"],
      frameSrc: [
        'app-eu1.hubspot.com', // HubSpot support chat
        'headway-widget.net', // Headway changelog widget
        'js.chargebee.com', // Chargebee.js payment components
        'flagsmith.chargebee.com', // Chargebee checkout and billing portal
        '*.hcaptcha.com', // Chargebee checkout bot detection
        'app.howdygo.com', // HowdyGo interactive product demo
      ],
      imgSrc: [
        "'self'",
        'data:',
        'track-eu1.hubspot.com', // HubSpot tracking pixel
        'perf-eu1.hsforms.com', // HubSpot forms
        'cb-invoice-logos-prod.s3.us-east-1.amazonaws.com', // Chargebee logos
        '*.hcaptcha.com', // Chargebee checkout bot detection
        ...googleDomains.map((domain) => `www.${domain}`), // Google Ads conversions
        'googleads.g.doubleclick.net', // Google Ads conversions
        'ad.doubleclick.net', // Google Ads conversions
        'www.googletagmanager.com', // Google Ads tag
        '*.ads.linkedin.com', // LinkedIn Insight Tag
        'www.linkedin.com', // LinkedIn Insight Tag
        'cdn.prod.website-files.com', // Onboarding article thumbnails
      ],
      objectSrc: ["'none'"],
      reportUri: sentryDsn ? [sentrySecurityReportUri(sentryDsn)] : null,
      scriptSrc: [
        "'self'",
        'js-eu1.hs-scripts.com', // HubSpot tracking code loader
        'js-eu1.hs-analytics.net', // HubSpot analytics
        'js-eu1.hs-banner.com', // HubSpot cookie banner
        'js-eu1.usemessages.com', // HubSpot support chat
        'js-eu1.hubspot.com', // HubSpot calls-to-action
        'js-eu1.hsforms.net', // HubSpot contact sales form
        'js-eu1.hsadspixel.net', // HubSpot ads pixel
        'static.reo.dev', // Reo.dev visitor tracking
        'cdn.headwayapp.co', // Headway changelog widget
        'assets0.headwayapp.co', // Headway changelog widget
        'js.chargebee.com', // Chargebee.js checkout and billing portal
        'cdn.firstpromoter.com', // FirstPromoter referral tracking
        'js.howdygo.com', // HowdyGo interactive product demo
        'accounts.google.com', // Google sign-in
        'www.google-analytics.com', // Google Analytics
        'www.googletagmanager.com/gtag/', // Google Ads tag
        'googleads.g.doubleclick.net', // Google Ads conversions
        'snap.licdn.com', // LinkedIn Insight Tag
      ],
      styleSrc: [
        "'self'",
        'js.chargebee.com', // Chargebee.js checkout and billing portal
        "'unsafe-inline'",
      ],
      workerSrc: [
        "'self'",
        'blob:', // Amplitude session replay worker
      ],
    },
    reportOnly: true,
    useDefaults: false,
  })

module.exports = (env) => [
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: helmet.contentSecurityPolicy.dangerouslyDisableDefaultSrc,
      frameAncestors: ["'none'"],
    },
    useDefaults: false,
  }),
  ...(env.VERCEL_ENV === 'production'
    ? [productionAllowlistReportOnly(env.SENTRY_API_KEY)]
    : []),
  helmet.xFrameOptions({ action: 'deny' }),
  helmet.xContentTypeOptions(),
  helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }),
  helmet.xPoweredBy(),
]
