import type { SdkLang } from './sdkLangs'

// Which card the step shows.
export type ConnectStepKey = 'install' | 'snippet'

export type ConnectStep = { key: ConnectStepKey; title: string }

const INSTALL: ConnectStep = { key: 'install', title: 'Install the SDK' }
const WIRE: ConnectStep = {
  key: 'snippet',
  title: 'Wire it in & take instant control of what users see',
}
const REQUEST: ConnectStep = { key: 'snippet', title: 'Request your flags' }

// A direct API call has nothing to install, so the request is step 1.
export const getConnectSteps = (lang: SdkLang): ConnectStep[] =>
  lang.directApi ? [REQUEST] : [INSTALL, WIRE]
