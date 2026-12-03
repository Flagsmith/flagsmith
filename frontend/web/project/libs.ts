import flagsmith from '@flagsmith/flagsmith'
import * as Sentry from '@sentry/browser'
import { isMobile } from 'react-device-detect'
import propTypes from 'prop-types'
import Project from 'common/project'
// @ts-ignore The minified build ships without type declarations.
import moment from 'moment/min/moment.min'
import React from 'react'
import ReactDOM from 'react-dom'
import { Link, NavLink } from 'react-router-dom'

Object.assign(window, {
  Any: propTypes.any,
  Link,
  NavLink,
  OptionalArray: propTypes.array,
  OptionalBool: propTypes.bool,
  OptionalElement: propTypes.element,
  OptionalFunc: propTypes.func,
  OptionalNode: propTypes.node,
  OptionalNumber: propTypes.number,
  OptionalObject: propTypes.object,
  OptionalString: propTypes.string,
  React,
  ReactDOM,
  RequiredArray: propTypes.array.isRequired,
  RequiredBool: propTypes.bool.isRequired,
  RequiredElement: propTypes.node.isRequired,
  RequiredFunc: propTypes.func.isRequired,
  RequiredNode: propTypes.node.isRequired,
  RequiredNumber: propTypes.number.isRequired,
  RequiredObject: propTypes.object.isRequired,
  RequiredString: propTypes.string.isRequired,
  flagsmith,
  isMobile: isMobile || $(window).width() <= 576,
  moment,
  oneOf: propTypes.oneOf,
  oneOfType: propTypes.oneOfType,
  propTypes,
})

const loadScript = (src: string) => {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  const first = document.getElementsByTagName('script')[0]
  first.parentNode?.insertBefore(script, first)
}

// Analytics, not loaded in E2E runs, where widgets can overlay the UI
const disableThirdPartyScripts = !!window.E2E

if (Project.ga && !disableThirdPartyScripts) {
  // The standard analytics.js snippet: queue calls until the script loads.
  window.GoogleAnalyticsObject = 'ga'
  if (typeof window.ga !== 'function') {
    const queue: IArguments[] = []
    const gaQueue = Object.assign(
      function () {
        // eslint-disable-next-line prefer-rest-params
        queue.push(arguments)
      },
      { l: Date.now(), q: queue },
    )
    Object.assign(window, { ga: gaQueue })
  }
  loadScript('https://www.google-analytics.com/analytics.js')
  ga('create', Project.ga, 'auto')
}

if (
  typeof SENTRY_RELEASE_VERSION !== 'undefined' &&
  Project.sentry &&
  typeof Sentry !== 'undefined'
) {
  Sentry.init({
    dsn: Project.sentry,
    environment: Project.env,
    release: SENTRY_RELEASE_VERSION,
  })
}

if (Project.linkedinPartnerTracking) {
  const linkedinPartnerId = '5747572'
  window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || []
  window._linkedin_data_partner_ids.push(linkedinPartnerId)
  if (!window.lintrk) {
    const queue: [string, { conversion_id: number | string }][] = []
    window.lintrk = Object.assign(
      (action: string, data: { conversion_id: number | string }) => {
        queue.push([action, data])
      },
      { q: queue },
    )
  }
  const script = document.createElement('script')
  script.type = 'text/javascript'
  script.async = true
  script.src = 'https://snap.licdn.com/li.lms-analytics/insight.min.js'
  const first = document.getElementsByTagName('script')[0]
  first.parentNode?.insertBefore(script, first)
  const img = document.createElement('img')
  img.setAttribute('height', '1')
  img.setAttribute('width', '1')
  img.setAttribute('style', 'display:none;')
  img.setAttribute('alt', '')
  img.setAttribute(
    'src',
    'https://px.ads.linkedin.com/collect/?pid=5747572&fmt=gif',
  )
  document.body.appendChild(img)
}

if (Project.hubspot && !disableThirdPartyScripts) {
  // Must be set before the script loads. The chat widget is loaded by
  // common/loadChat behind the hubspot_chat flag, not by chatflow targeting.
  Object.assign(window, { hsConversationsSettings: { loadImmediately: false } })
  const script = document.createElement('script')
  script.type = 'text/javascript'
  script.id = 'hs-script-loader'
  script.async = true
  script.defer = true
  script.src = Project.hubspot

  document.head.appendChild(script)
}
