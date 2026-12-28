import type { SdkLang } from './sdkLangs'

export type ConnectStepKey = 'install' | 'wire'

export type ConnectStep = { key: ConnectStepKey; title: string }

// A direct API call has nothing to install, so the request is step 1.
export const getConnectSteps = (lang: SdkLang): ConnectStep[] =>
  lang.directApi
    ? [{ key: 'wire', title: 'Request your flags' }]
    : [
        { key: 'install', title: 'Install the SDK' },
        {
          key: 'wire',
          title: 'Wire it in & take instant control of what users see',
        },
      ]
