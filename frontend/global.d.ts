import { Component, FC, ReactNode } from 'react'
import _Select from './web/components/Select'
export type OpenConfirm = {
  title: ReactNode
  body: ReactNode
  onYes: () => void
  onNo?: () => void
  destructive?: boolean
  yesText?: string
  noText?: string
}
import { TooltipProps } from './web/components/Tooltip'
declare namespace UniversalAnalytics {
  interface PageviewFieldsObject {
    hitType: 'pageview' | 'event'
    location?: string
    page?: string
    title?: string
    [key: string]: any
  }
}
export declare const openModal: (name?: string) => Promise<void>
declare global {
  function ga(
    command: 'send',
    fields: UniversalAnalytics.PageviewFieldsObject,
  ): void
  function ga(command: 'create', trackingId: string, cookieDomain: string): void
  const openModal: (
    title: ReactNode,
    body?: ReactNode,
    className?: string,
    onClose?: () => void,
  ) => void
  const openModal2: (
    title: ReactNode,
    body?: ReactNode,
    className?: string,
    onClose?: () => void,
  ) => void
  const openConfirm: (data: OpenConfirm) => void
  const Row: typeof Component
  const toast: (
    value: ReactNode,
    theme?: string,
    expiry?: number,
    action?: { buttonText: string; onClick: () => void },
  ) => void
  const Flex: typeof Component
  const isMobile: boolean
  const FormGroup: typeof Component
  const Select: typeof _Select
  const Column: typeof Component
  const Loader: typeof Component
  const Input: typeof Component
  const Button: typeof Component
  const E2E: boolean
  const closeModal: () => void
  const closeModal2: () => void
  const toast: (message: string) => void
  const Tooltip: FC<TooltipProps>
  const API: {
    trackPage: (title: string, path?: string) => void
    trackEvent: (data: {
      category: string
      event: string
      label?: string
      extra?: Record<string, any>
    }) => void
    trackTraits: (traits: Record<string, any>) => void
    [key: string]: any
  }
  const Utils: typeof Utils
  const AsyncStorage: {
    setItem: (key: string, value: string) => void
    getItem: (key: string) => Promise<string | null>
    removeItem: (key: string) => void
    [key: string]: any
  }
  const PanelSearch: typeof Component
  const CodeHelp: typeof Component
  // Chargebee SDK (loaded via useScript)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Chargebee: any
  // jQuery, put on window by web/project/polyfil.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const $: any
  // Replaced at build time by the bundler.
  const SENTRY_RELEASE_VERSION: string

  // Hot module replacement, added by the dev server.
  namespace NodeJS {
    interface Module {
      hot?: { accept: () => void }
    }
  }

  interface Window {
    E2E: boolean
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
