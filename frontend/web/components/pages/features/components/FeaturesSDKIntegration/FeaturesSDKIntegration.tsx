import React, { FC } from 'react'
import TryIt from 'components/TryIt'
import ContentCard from 'components/base/grid/ContentCard'
import Link from 'components/base/link'
import ConnectPanel from 'components/connect/ConnectPanel'
import { FALLBACK_FEATURE_NAME } from 'components/pages/features/components/connectDefaults'
import './FeaturesSDKIntegration.scss'

// The connect banner scrolls here.
export const SDK_SETUP_ID = 'sdk-setup'

type FeaturesSDKIntegrationProps = {
  environmentId: string
  environmentName?: string
  // A flag of this project, so the snippets wire in something real.
  featureName?: string
  totalFeatures?: number
}

export const FeaturesSDKIntegration: FC<FeaturesSDKIntegrationProps> = ({
  environmentId,
  environmentName,
  featureName = FALLBACK_FEATURE_NAME,
  totalFeatures,
}) => (
  <div id={SDK_SETUP_ID} className='features-sdk-integration mt-5 pb-4'>
    <ContentCard
      background='white'
      title='Use these flags in your code'
      description={`Snippets carry this environment’s key. Everything here works for ${
        environmentName || 'this environment'
      } only.`}
      action={
        <Link href='https://docs.flagsmith.com' target='_blank'>
          Docs ↗
        </Link>
      }
    >
      <ConnectPanel environmentKey={environmentId} featureName={featureName} />
      {/* TryIt keeps its own gating and heading; it renders nothing until
          the try_it flag is on and the project has enough flags. */}
      <TryIt
        heading='See what your app gets'
        title='Calls the API with this environment’s key and shows what your app gets.'
        environmentId={environmentId}
        totalFeatures={totalFeatures}
      />
    </ContentCard>
  </div>
)
