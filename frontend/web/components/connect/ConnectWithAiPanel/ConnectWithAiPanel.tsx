import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import Constants from 'common/constants'
import { BodyText } from 'components/base/typography'
import CodePlaceholder from 'components/connect/CodePlaceholder'
import { useCopyFeedback } from 'components/connect/hooks/useCopyFeedback'
import './ConnectWithAiPanel.scss'

const PROMPT_PLACEHOLDER_WIDTHS = ['70%', '90%', '55%']

export type ConnectWithAiPanelProps = {
  environmentKey: string
  featureName: string
  onCopyPrompt?: () => void
  // Setup still running: no environment key or flag yet.
  loading?: boolean
}

// "Connect with AI" tab: an agent-agnostic prompt the user pastes into their
// coding agent. The prompt carries the pre-created env key + flag so an agent
// can wire it in with zero setup. Off the default SaaS endpoint we inject the
// real API base URL (the SDK would otherwise default to edge and silently fail
// to auth), and tell the agent to confirm a real evaluation before claiming
// success.
const ConnectWithAiPanel: FC<ConnectWithAiPanelProps> = ({
  environmentKey,
  featureName,
  loading,
  onCopyPrompt,
}) => {
  const { copied, copy } = useCopyFeedback()

  const apiBaseUrl = Constants.getFlagsmithSDKUrl()
  const apiLine = Constants.isCustomFlagsmithUrl()
    ? `\n- API base URL: ${apiBaseUrl} (use as the SDK's api/apiUrl)`
    : ''
  const aiPrompt = `Set up Flagsmith in this project.
- Environment key: ${environmentKey}
- Flag: ${featureName}${apiLine}
Detect my stack, install the SDK, and wire ${featureName} into one place. Then run the app and confirm ${featureName} actually evaluates before telling me it worked.`

  return (
    <>
      <BodyText weight='semibold' className='text-default'>
        Paste this into your AI coding agent’s chat
      </BodyText>
      <div className='bg-surface-muted p-3 d-flex align-items-start gap-3 rounded-md'>
        {loading ? (
          <CodePlaceholder
            className='flex-fill'
            widths={PROMPT_PLACEHOLDER_WIDTHS}
          />
        ) : (
          <code className='connect-with-ai__prompt-text font-monospace flex-fill'>
            {aiPrompt}
          </code>
        )}
        <Button
          variant='outline'
          size='small'
          disabled={loading}
          onClick={async () => {
            if (await copy(aiPrompt)) {
              onCopyPrompt?.()
            }
          }}
        >
          <span
            className='d-inline-flex align-items-center gap-1'
            aria-live='polite'
          >
            <Icon name='copy' width={14} />
            {copied ? 'Copied' : 'Copy'}
          </span>
        </Button>
      </div>
      <div>
        <BodyText weight='semibold' className='text-default'>
          What happens next
        </BodyText>
        <ul className='text-muted mt-2 mb-0 ps-3'>
          <li className='mb-1'>
            Detects your stack: language, framework and package manager.
          </li>
          <li className='mb-1'>
            Installs the Flagsmith SDK and wires it into your code.
          </li>
          <li className='mb-1'>
            Uses your flag{featureName && ` ${featureName}`} and verifies it’s
            working.
          </li>
        </ul>
      </div>
    </>
  )
}

export default ConnectWithAiPanel
