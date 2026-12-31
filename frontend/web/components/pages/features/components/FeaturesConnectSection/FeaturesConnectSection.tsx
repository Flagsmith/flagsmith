import { FC } from 'react'
import ContentCard from 'components/base/grid/ContentCard'
import ConnectPanel from 'components/connect/ConnectPanel'
import EnvironmentDocumentCodeHelp from 'components/EnvironmentDocumentCodeHelp'
import TryIt from 'components/TryIt'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Utils from 'common/utils/utils'
import McpRow from './McpRow'
import type { Environment } from 'common/types/responses'
import { CONNECT_SECTION_ID } from 'components/connect/connectSection'
import { useConnectFeatureName } from './useConnectFeatureName'
import { useEnvironmentConnected } from 'components/connect/hooks/useEnvironmentConnected'

type FeaturesConnectSectionProps = {
  projectId: number
  // The environment's API key, as the rest of the page takes it.
  environmentId: string
  environment?: Environment
  totalFeatures?: number
}

// The new onboarding flow's code section, with the same connect panel as setup.
const FeaturesConnectSection: FC<FeaturesConnectSectionProps> = ({
  environment,
  environmentId,
  projectId,
  totalFeatures,
}) => {
  const connected = useEnvironmentConnected(environmentId)
  const { featureName, retry, status } = useConnectFeatureName(
    projectId,
    environment?.id,
  )

  return (
    // Named and focusable, so the connect banner can move focus here.
    <section
      id={CONNECT_SECTION_ID}
      tabIndex={-1}
      aria-label='Use these flags in your code'
      className='mt-5 pb-4'
    >
      <ContentCard
        background='white'
        title='Use these flags in your code'
        description={`Snippets carry this environment’s key. Everything here works for ${
          environment?.name || 'this environment'
        } only.`}
      >
        {status === 'error' ? (
          <Banner
            type='error'
            action={
              <Button size='small' theme='text' onClick={retry}>
                Retry
              </Button>
            }
          >
            We couldn’t load your flags for the snippets.
          </Banner>
        ) : (
          <ConnectPanel
            environmentKey={environmentId}
            featureName={featureName}
            loading={status === 'loading'}
          />
        )}
        <EnvironmentDocumentCodeHelp
          title='Optional: ship defaults so your app works offline'
          projectId={projectId}
          environmentId={environmentId}
        />
        {Utils.hasIntegration('mcp') && <McpRow projectId={projectId} />}
        {connected && (
          <TryIt
            title='Test what values are being returned from the API on this environment'
            environmentId={environmentId}
            totalFeatures={totalFeatures}
            // Only shown after the first evaluation, so one flag is enough.
            minFlags={1}
          />
        )}
      </ContentCard>
    </section>
  )
}

export default FeaturesConnectSection
