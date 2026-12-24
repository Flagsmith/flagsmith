const helmet = require('helmet')
const googleSources = require('./google-domains')
const hubspotSources = require('./hubspot-domains')

const sentrySecurityReportUri = (sentryDsn, release) => {
  const { host, pathname, protocol, username } = new URL(sentryDsn)
  const params = new URLSearchParams({
    sentry_key: username,
    sentry_environment: 'prod',
    ...(release ? { sentry_release: release } : {}),
  })
  return `${protocol}//${host}/api${pathname}/security/?${params}`
}

const productionAllowlist = (sentryDsn, release) =>
  helmet.contentSecurityPolicy({
    directives: {
      baseUri: ["'self'"],
      childSrc: [
        ...hubspotSources.childSrc, // HubSpot
      ],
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
        ...hubspotSources.connectSrc, // HubSpot
        'flagsmith.chargebeestaticv2.com', // Chargebee.js static assets
        ...googleSources.connectSrc, // Google
        '*.ads.linkedin.com', // LinkedIn Insight Tag
      ],
      defaultSrc: ["'self'"],
      fontSrc: [
        "'self'",
        'data:', // Embedded fonts
        ...googleSources.fontSrc, // Google
      ],
      frameAncestors: ["'none'"],
      frameSrc: [
        ...hubspotSources.frameSrc, // HubSpot
        'headway-widget.net', // Headway changelog widget
        'js.chargebee.com', // Chargebee.js payment components
        'flagsmith.chargebee.com', // Chargebee checkout and billing portal
        '*.hcaptcha.com', // Chargebee checkout bot detection
        'app.howdygo.com', // HowdyGo interactive product demo
        ...googleSources.frameSrc, // Google
      ],
      imgSrc: [
        "'self'",
        'data:',
        ...hubspotSources.imgSrc, // HubSpot
        'cb-invoice-logos-prod.s3.us-east-1.amazonaws.com', // Chargebee logos
        '*.hcaptcha.com', // Chargebee checkout bot detection
        ...googleSources.imgSrc, // Google
        '*.ads.linkedin.com', // LinkedIn Insight Tag
        'www.linkedin.com', // LinkedIn Insight Tag
        'cdn.prod.website-files.com', // Onboarding article thumbnails
      ],
      objectSrc: ["'none'"],
      // Every deployment builds this policy, with or without a Sentry key
      reportUri: sentryDsn
        ? [sentrySecurityReportUri(sentryDsn, release)]
        : null,
      scriptSrc: [
        "'self'",
        "'report-sample'", // Script excerpt in violation reports
        ...hubspotSources.scriptSrc, // HubSpot
        'static.reo.dev', // Reo.dev visitor tracking
        'cdn.headwayapp.co', // Headway changelog widget
        'assets0.headwayapp.co', // Headway changelog widget
        'js.chargebee.com', // Chargebee.js checkout and billing portal
        'cdn.firstpromoter.com', // FirstPromoter referral tracking
        'js.howdygo.com', // HowdyGo interactive product demo
        ...googleSources.scriptSrc, // Google
        'snap.licdn.com', // LinkedIn Insight Tag
      ],
      styleSrc: [
        "'self'",
        'js.chargebee.com', // Chargebee.js checkout and billing portal
        ...googleSources.styleSrc, // Google
        "'unsafe-inline'",
      ],
      workerSrc: [
        "'self'",
        'blob:', // Amplitude session replay worker
      ],
    },
    useDefaults: false,
  })

module.exports = (env, deployedCommitSha) => {
  const productionSaasPolicy = productionAllowlist(
    env.SENTRY_API_KEY,
    deployedCommitSha,
  )
  const framingOnlyPolicy = helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: helmet.contentSecurityPolicy.dangerouslyDisableDefaultSrc,
      frameAncestors: ["'none'"],
    },
    useDefaults: false,
  })
  return [
    (req, res, next) =>
      req.headers.host === 'app.flagsmith.com'
        ? productionSaasPolicy(req, res, next)
        : framingOnlyPolicy(req, res, next),
    helmet.xFrameOptions({ action: 'deny' }),
    helmet.xContentTypeOptions(),
    helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }),
    helmet.xPoweredBy(),
  ]
}
