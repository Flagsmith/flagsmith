const helmet = require('helmet')
const googleSources = require('./google-domains')

// Tagging reports with the deployed commit lets Sentry tell violations from
// tabs still holding an older policy apart, so "resolve in next release" sticks.
const sentrySecurityReportUri = (sentryDsn, release) => {
  const { host, pathname, protocol, username } = new URL(sentryDsn)
  const params = new URLSearchParams({
    sentry_key: username,
    sentry_environment: 'prod',
    ...(release ? { sentry_release: release } : {}),
  })
  return `${protocol}//${host}/api${pathname}/security/?${params}`
}

const productionAllowlistReportOnly = (sentryDsn, release) =>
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
        'perf-eu1.hsforms.com', // HubSpot forms
        'flagsmith.chargebeestaticv2.com', // Chargebee.js static assets
        ...googleSources.connectSrc, // Google Analytics, Ads and sign-in
        '*.ads.linkedin.com', // LinkedIn Insight Tag
      ],
      defaultSrc: ["'self'"],
      fontSrc: [
        "'self'",
        'data:', // Embedded fonts
        ...googleSources.fontSrc, // Google Fonts
      ],
      frameAncestors: ["'none'"],
      frameSrc: [
        'app-eu1.hubspot.com', // HubSpot support chat
        'headway-widget.net', // Headway changelog widget
        'js.chargebee.com', // Chargebee.js payment components
        'flagsmith.chargebee.com', // Chargebee checkout and billing portal
        '*.hcaptcha.com', // Chargebee checkout bot detection
        'app.howdygo.com', // HowdyGo interactive product demo
        ...googleSources.frameSrc, // Google Analytics, Ads and sign-in
      ],
      imgSrc: [
        "'self'",
        'data:',
        'track-eu1.hubspot.com', // HubSpot tracking pixel
        'perf-eu1.hsforms.com', // HubSpot forms
        'cb-invoice-logos-prod.s3.us-east-1.amazonaws.com', // Chargebee logos
        '*.hcaptcha.com', // Chargebee checkout bot detection
        ...googleSources.imgSrc, // Google Analytics and Ads
        '*.ads.linkedin.com', // LinkedIn Insight Tag
        'www.linkedin.com', // LinkedIn Insight Tag
        'cdn.prod.website-files.com', // Onboarding article thumbnails
      ],
      objectSrc: ["'none'"],
      reportUri: sentryDsn
        ? [sentrySecurityReportUri(sentryDsn, release)]
        : null,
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
        ...googleSources.scriptSrc, // Google Analytics, Ads and sign-in
        'snap.licdn.com', // LinkedIn Insight Tag
      ],
      styleSrc: [
        "'self'",
        'js.chargebee.com', // Chargebee.js checkout and billing portal
        ...googleSources.styleSrc, // Google sign-in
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
    ? [
        productionAllowlistReportOnly(
          env.SENTRY_API_KEY,
          env.VERCEL_GIT_COMMIT_SHA,
        ),
      ]
    : []),
  helmet.xFrameOptions({ action: 'deny' }),
  helmet.xContentTypeOptions(),
  helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }),
  helmet.xPoweredBy(),
]
