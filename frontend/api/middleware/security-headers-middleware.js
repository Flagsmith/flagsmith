const helmet = require('helmet')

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
        'api.flagsmith.com',
        'edge.api.flagsmith.com',
        'events.api.flagsmith.com',
        'realtime.flagsmith.com',
        'api.eu.amplitude.com',
        'sr-client-cfg.eu.amplitude.com',
        'api-sr.eu.amplitude.com',
        'o486744.ingest.sentry.io',
        'api.reo.dev',
        'api-eu1.hubapi.com',
        'api-eu1.hubspot.com',
        'cta-eu1.hubspot.com',
        'flagsmith.chargebeestaticv2.com',
        'www.google-analytics.com',
        'analytics.google.com',
        'www.google.com',
        'stats.g.doubleclick.net',
        'ad.doubleclick.net',
        'px.ads.linkedin.com',
      ],
      defaultSrc: ["'self'"],
      frameAncestors: ["'none'"],
      frameSrc: [
        'app-eu1.hubspot.com',
        'headway-widget.net',
        'js.chargebee.com',
        'flagsmith.chargebee.com',
        '*.hcaptcha.com',
        'app.howdygo.com',
      ],
      imgSrc: [
        "'self'",
        'data:',
        'track-eu1.hubspot.com',
        'perf-eu1.hsforms.com',
        'cb-invoice-logos-prod.s3.us-east-1.amazonaws.com',
        '*.hcaptcha.com',
        'www.google.com',
        'googleads.g.doubleclick.net',
        'www.googletagmanager.com/gtag/',
        '*.ads.linkedin.com',
        'www.linkedin.com',
        'cdn.prod.website-files.com',
      ],
      objectSrc: ["'none'"],
      reportUri: sentryDsn ? [sentrySecurityReportUri(sentryDsn)] : null,
      scriptSrc: [
        "'self'",
        'js-eu1.hs-scripts.com',
        'js-eu1.hs-analytics.net',
        'js-eu1.hs-banner.com',
        'js-eu1.usemessages.com',
        'js-eu1.hubspot.com',
        'js-eu1.hsforms.net',
        'js-eu1.hsadspixel.net',
        'static.reo.dev',
        'cdn.headwayapp.co',
        'assets0.headwayapp.co',
        'js.chargebee.com',
        'cdn.firstpromoter.com',
        'js.howdygo.com',
        'accounts.google.com',
        'www.google-analytics.com',
        'www.googletagmanager.com/gtag/',
        'googleads.g.doubleclick.net',
        'snap.licdn.com',
      ],
      styleSrc: ["'self'", 'js.chargebee.com', "'unsafe-inline'"],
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
