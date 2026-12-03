// Globals that third-party scripts and the bundler provide. The app's own
// modules are imported, never put on window.
declare namespace UniversalAnalytics {
  interface PageviewFieldsObject {
    hitType: 'pageview' | 'event'
    location?: string
    page?: string
    title?: string
    [key: string]: any
  }
}
declare global {
  function ga(
    command: 'send',
    fields: UniversalAnalytics.PageviewFieldsObject,
  ): void
  function ga(command: 'create', trackingId: string, cookieDomain: string): void
  // Chargebee SDK (loaded via useScript)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Chargebee: any
  // Replaced at build time by the bundler.
  const SENTRY_RELEASE_VERSION: string

  // Hot module replacement, added by the dev server.
  namespace NodeJS {
    interface Module {
      hot?: { accept: () => void }
    }
  }

  interface Window {
    // Set by the E2E runner before the app loads.
    E2E?: boolean
    // LinkedIn Insight tag, loaded only where partner tracking is on.
    lintrk?: (action: string, data: { conversion_id: number | string }) => void
    _linkedin_data_partner_ids?: string[]
    // Google Analytics queue name, read by analytics.js.
    GoogleAnalyticsObject?: string
    // FirstPromoter queue, replaced by fpr.js once it loads.
    fpr?: (...args: unknown[]) => void
    // Runtime config injected before the bundle, see common/project.js.
    projectOverrides?: Record<string, unknown>
  }
}

// Lets a style object set CSS custom properties, the one inline style the lint
// rule allows (runtime values feeding a SCSS class).
declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined
  }
}

export {}
