import React, { FC, ReactNode, useState } from 'react'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'
import ConnectWithAiPanel from 'components/connect/ConnectWithAiPanel'
import ConnectYourCodePanel from 'components/connect/ConnectYourCodePanel'
import { ServerSideKey } from 'components/connect/hooks/useServerSideKey'
import { SdkLang } from 'components/connect/sdkLangs'
import './ConnectPanel.scss'

export type ConnectTab = 'manual' | 'ai'

// In the order the tabs show: your code first, AI at the end of the row
const CONNECT_TABS: ConnectTab[] = ['manual', 'ai']

export type ConnectPanelProps = {
  environmentKey: string
  featureName: string
  onCopyInstall?: (sdk: string) => void
  onCopyWire?: (sdk: string) => void
  onCopyPrompt?: () => void
  onSelectSdk?: (sdk: string) => void
  onSelectTab?: (tab: ConnectTab) => void
  // Setup still running: no environment key or flag yet.
  loading?: boolean
  serverSideKey?: ServerSideKey
  codeLayout?: 'list' | 'chips'
  // An optional step after wiring the code, given the chosen SDK.
  codeExtraStep?: (lang: SdkLang) => ReactNode
  // Shown under the AI prompt.
  aiFooter?: ReactNode
}

// Two ways to connect an app to a real flag, shared by onboarding and the
// features page: paste an agent-agnostic
// prompt ("Connect with AI"), or copy the install + wire snippets for a chosen
// SDK ("Connect your code"). Both carry the real env key + flag; nothing faked.
// This is the shell; each panel's content lives in its own file.
const ConnectPanel: FC<ConnectPanelProps> = ({
  aiFooter,
  codeExtraStep,
  codeLayout,
  environmentKey,
  featureName,
  loading,
  onCopyInstall,
  onCopyPrompt,
  onCopyWire,
  onSelectSdk,
  onSelectTab,
  serverSideKey,
}) => {
  const [tab, setTab] = useState<ConnectTab>('manual')

  return (
    <div className='connect-panel rounded-lg shadow-md bg-surface-subtle'>
      <Tabs
        aria-label='Connect your app'
        value={CONNECT_TABS.indexOf(tab)}
        onChange={(index) => {
          const next = CONNECT_TABS[index]
          if (next === tab) return
          setTab(next)
          onSelectTab?.(next)
        }}
      >
        <TabItem tabLabel='Connect your code'>
          <div className='d-flex flex-column gap-4 mt-4'>
            <ConnectYourCodePanel
              loading={loading}
              environmentKey={environmentKey}
              featureName={featureName}
              onCopyInstall={onCopyInstall}
              onCopyWire={onCopyWire}
              onSelectSdk={onSelectSdk}
              serverSideKey={serverSideKey}
              layout={codeLayout}
              extraStep={codeExtraStep}
            />
          </div>
        </TabItem>
        <TabItem
          alignEnd
          tabLabelString='Connect with AI'
          tabLabel={
            <>
              <span className='text-action' aria-hidden>
                ✦
              </span>{' '}
              Connect with AI
            </>
          }
        >
          <div className='d-flex flex-column gap-3 mt-4'>
            <ConnectWithAiPanel
              loading={loading}
              environmentKey={environmentKey}
              featureName={featureName}
              onCopyPrompt={onCopyPrompt}
            />
            {aiFooter}
          </div>
        </TabItem>
      </Tabs>
    </div>
  )
}

export default ConnectPanel
