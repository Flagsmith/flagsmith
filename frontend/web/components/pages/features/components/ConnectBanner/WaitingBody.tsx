import React, { FC, useState } from 'react'
import Button from 'components/base/forms/Button'
import ChipRadioGroup, { ChipRadioOption } from 'components/base/ChipRadioGroup'
import { BodyText } from 'components/base/typography'
import ConnectWithAiPanel from 'components/connect/ConnectWithAiPanel'
import { SDK_SETUP_ID } from 'components/pages/features/components/FeaturesSDKIntegration'
import CurlCommand from './CurlCommand'
import { scrollToSection } from './scrollToSection'
import { trackConnectBannerAction } from './tracking'

type ConnectChoice = 'ai' | 'curl'

const CHOICES: ChipRadioOption<ConnectChoice>[] = [
  { id: 'ai', label: 'Ask your AI assistant' },
  { id: 'curl', label: 'Run one command' },
]

type WaitingBodyProps = {
  environmentKey: string
  featureName: string
}

// Three ways to a first evaluation. Adding the SDK leads, and jumps to the
// snippets on this page; the other two open here once picked.
const WaitingBody: FC<WaitingBodyProps> = ({ environmentKey, featureName }) => {
  const [choice, setChoice] = useState<ConnectChoice | null>(null)

  const onSelect = (next: ConnectChoice) => {
    if (next !== choice) trackConnectBannerAction(next)
    setChoice(next)
  }

  const goToSnippets = () => {
    trackConnectBannerAction('add_sdk')
    scrollToSection(SDK_SETUP_ID)
  }

  return (
    <div className='d-flex flex-column gap-3'>
      <BodyText>Get your flags evaluated once. Pick a way:</BodyText>
      <div className='d-flex flex-wrap align-items-center gap-2'>
        <Button size='small' onClick={goToSnippets}>
          Add the SDK
        </Button>
        <ChipRadioGroup
          aria-label='Other ways to connect'
          options={CHOICES}
          value={choice}
          onChange={onSelect}
        />
      </div>
      {choice === 'ai' && (
        <div className='d-flex flex-column gap-3'>
          <ConnectWithAiPanel
            environmentKey={environmentKey}
            featureName={featureName}
          />
        </div>
      )}
      {choice === 'curl' && <CurlCommand environmentKey={environmentKey} />}
    </div>
  )
}

export default WaitingBody
