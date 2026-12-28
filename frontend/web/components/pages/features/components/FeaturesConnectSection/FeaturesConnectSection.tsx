import { FC } from 'react'
import ContentCard from 'components/base/grid/ContentCard'
import ConnectPanel from 'components/connect/ConnectPanel'
import EnvironmentDocumentCodeHelp from 'components/EnvironmentDocumentCodeHelp'
import TryIt from 'components/TryIt'
import Utils from 'common/utils/utils'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import McpRow from './McpRow'
import { isEnvironmentConnected } from 'components/connect/connectSection'
import type { Environment } from 'common/types/responses'
import { useConnectFeatureName } from './useConnectFeatureName'

type FeaturesConnectSectionProps = {
  projectId: number
  // The environment's API key, as the rest of the page takes it.
  environmentId: string
  environment?: Environment
  totalFeatures?: number
}

// The features page's code section for the new onboarding flow: the same
// connect panel as setup.
const FeaturesConnectSection: FC<FeaturesConnectSectionProps> = ({
  environment,
  environmentId,
  projectId,
  totalFeatures,
}) => {
  const { data: status } = useGetEnvironmentOnboardingStatusQuery({
    environmentKey: environmentId,
  })
  const { featureName, isLoading } = useConnectFeatureName(
    projectId,
    environment?.id,
  )

  return (
    <div className='mt-5 pb-4'>
      <ContentCard
        background='white'
        title='Use these flags in your code'
        description={`Snippets carry this environment’s key. Everything here works for ${
          environment?.name || 'this environment'
        } only.`}
      >
        <ConnectPanel
          environmentKey={environmentId}
          featureName={featureName}
          loading={isLoading}
        />
        <EnvironmentDocumentCodeHelp
          title='Optional: ship defaults so your app works offline'
          projectId={projectId}
          environmentId={environmentId}
        />
        {Utils.hasIntegration('mcp') && <McpRow projectId={projectId} />}
        {isEnvironmentConnected(status) && (
          <TryIt
            title='Test what values are being returned from the API on this environment'
            environmentId={environmentId}
            totalFeatures={totalFeatures}
          />
        )}
      </ContentCard>
    </div>
  )
}

export default FeaturesConnectSection
