const { sourcesFor } = require('./csp-source-groups')

// https://knowledge.hubspot.com/domains-and-urls/ssl-and-domain-security-in-hubspot
const ads = {
  scriptSrc: ['*.hsadspixel.net'],
}

const analytics = {
  scriptSrc: ['*.hs-analytics.net'],
}

const api = {
  connectSrc: ['*.hubapi.com'],
}

const callsToAction = {
  connectSrc: ['js.hscta.net', 'js-eu1.hscta.net', '*.hubspot.com'],
  frameSrc: ['*.hubspot.com', '*.hs-sites.com', '*.hs-sites-eu1.com'],
  imgSrc: [
    'js.hscta.net',
    'js-eu1.hscta.net',
    'no-cache.hubspot.com',
    'hsctaimages.net',
    'eu1.hsctaimages.net',
    '*.hubspot.com',
  ],
  scriptSrc: [
    'js.hscta.net',
    'js-eu1.hscta.net',
    'js.hscta.com',
    'js-eu1.hscta.com',
    '*.hubspot.com',
  ],
}

const content = {
  scriptSrc: ['static.hsappstatic.net'],
}

const conversations = {
  connectSrc: ['*.hubspot.com'],
  frameSrc: ['*.hubspot.com'],
  imgSrc: ['*.hubspot.com'],
  scriptSrc: ['*.usemessages.com', '*.hubspot.com'],
}

const cookieBanner = {
  connectSrc: ['*.hs-banner.com'],
  scriptSrc: ['*.hs-banner.com'],
}

const userContent = [
  '*.hubspotusercontent00.net',
  '*.hubspotusercontent10.net',
  '*.hubspotusercontent20.net',
  '*.hubspotusercontent30.net',
  '*.hubspotusercontent40.net',
  '*.hubspotusercontent-eu1.net',
]

const files = {
  frameSrc: [
    '*.hubspot.net',
    'play.hubspotvideo.com',
    'play-eu1.hubspotvideo.com',
  ],
  imgSrc: [...userContent, '*.hubspot.net', 'cdn2.hubspot.net'],
  scriptSrc: [...userContent, '*.hubspot.net'],
  styleSrc: [...userContent, 'cdn2.hubspot.net'],
}

const forms = {
  childSrc: ['*.hsforms.com'],
  connectSrc: ['*.hscollectedforms.net', '*.hsforms.com'],
  frameSrc: ['*.hsforms.net', '*.hsforms.com'],
  imgSrc: ['*.hsforms.net', '*.hsforms.com'],
  scriptSrc: [
    '*.hscollectedforms.net',
    '*.hsleadflows.net',
    '*.hsforms.net',
    '*.hsforms.com',
  ],
}

const surveys = {
  scriptSrc: [
    '*.hubspotfeedback.com',
    'feedback.hubapi.com',
    'feedback-eu1.hubapi.com',
    'feedback-eu1.hubspotservicehub.com',
  ],
}

const trackingCode = {
  scriptSrc: ['*.hs-scripts.com'],
}

const groups = [
  ads,
  analytics,
  api,
  callsToAction,
  content,
  conversations,
  cookieBanner,
  files,
  forms,
  surveys,
  trackingCode,
]

module.exports = {
  childSrc: sourcesFor(groups, 'childSrc'),
  connectSrc: sourcesFor(groups, 'connectSrc'),
  frameSrc: sourcesFor(groups, 'frameSrc'),
  imgSrc: sourcesFor(groups, 'imgSrc'),
  scriptSrc: sourcesFor(groups, 'scriptSrc'),
  styleSrc: sourcesFor(groups, 'styleSrc'),
}
