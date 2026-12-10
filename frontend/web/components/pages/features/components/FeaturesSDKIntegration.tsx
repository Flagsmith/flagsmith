import React, { FC } from 'react'
import TryIt from 'components/TryIt'
import EnvironmentDocumentCodeHelp from 'components/EnvironmentDocumentCodeHelp'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import CalloutBar from 'components/CalloutBar'
import { openIntegrationModal } from 'components/integrations/openIntegrationModal'

// The connect banner scrolls here.
export const SDK_SETUP_ID = 'sdk-setup'

type FeaturesSDKIntegrationProps = {
  projectId: number
  environmentId: string
  totalFeatures?: number
}

export const FeaturesSDKIntegration: FC<FeaturesSDKIntegrationProps> = ({
  environmentId,
  projectId,
  totalFeatures,
}) => {
  const hasMcp = Utils.hasIntegration('mcp')
  return (
    <>
      <div id={SDK_SETUP_ID}>
        <FormGroup className='mt-5'>
          <CodeHelp
            title='1: Installing the SDK'
            snippets={Constants.codeHelp.INSTALL}
          />
          <CodeHelp
            title='2: Initialising your project'
            snippets={Constants.codeHelp.INIT(environmentId)}
          />
          <EnvironmentDocumentCodeHelp
            title='3: Providing feature defaults and support offline'
            projectId={projectId}
            environmentId={environmentId}
          />
          {hasMcp && (
            <CalloutBar
              theme='dark'
              icon={<>{'<>'}</>}
              prefix='Integration:'
              label='Manage flags with AI using our MCP'
              onClick={() =>
                openIntegrationModal('mcp', { projectId: String(projectId) })
              }
            />
          )}
        </FormGroup>
      </div>
      <FormGroup className='pb-4'>
        <TryIt
          title='Test what values are being returned from the API on this environment'
          environmentId={environmentId}
          totalFeatures={totalFeatures}
        />
      </FormGroup>
    </>
  )
}
