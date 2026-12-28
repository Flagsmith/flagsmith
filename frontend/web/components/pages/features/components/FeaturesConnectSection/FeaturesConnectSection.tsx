import { FC } from 'react'
import ContentCard from 'components/base/grid/ContentCard'
import ConnectPanel from 'components/connect/ConnectPanel'
import EnvironmentDocumentCodeHelp from 'components/EnvironmentDocumentCodeHelp'
import TryIt from 'components/TryIt'
import Utils from 'common/utils/utils'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import McpRow from './McpRow'
import { isEnvironmentConnected } from 'components/connect/connectSection'

type FeaturesConnectSectionProps = {
  projectId: number
  environmentId: string
  environmentName?: string
  featureName: string
  totalFeatures?: number
}

// The features page's code section for the new onboarding flow: the same
// connect panel as setup.
const FeaturesConnectSection: FC<FeaturesConnectSectionProps> = ({
  environmentId,
  environmentName,
  featureName,
  projectId,
  totalFeatures,
}) => {
  const { data: status } = useGetEnvironmentOnboardingStatusQuery({
    environmentKey: environmentId,
  })

  return (
    <div className='mt-5 pb-4'>
      <ContentCard
        background='white'
        title='Use these flags in your code'
        description={`Snippets carry this environment’s key. Everything here works for ${
          environmentName || 'this environment'
        } only.`}
      >
        <ConnectPanel
          environmentKey={environmentId}
          featureName={featureName}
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
