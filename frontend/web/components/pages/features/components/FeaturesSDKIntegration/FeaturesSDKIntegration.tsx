import React, { FC, useEffect, useRef } from 'react'
import TryIt from 'components/TryIt'
import ContentCard from 'components/base/grid/ContentCard'
import Link from 'components/base/link'
import ConnectPanel from 'components/connect/ConnectPanel'
import { useServerSideKey } from 'components/connect/hooks/useServerSideKey'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import Utils from 'common/utils/utils'
import { FALLBACK_FEATURE_NAME } from 'components/pages/features/components/connectDefaults'
import McpStep from './McpStep'
import OfflineStep from './OfflineStep'
import './FeaturesSDKIntegration.scss'

// The connect banner scrolls here.
export const SDK_SETUP_ID = 'sdk-setup'

type FeaturesSDKIntegrationProps = {
  projectId: number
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
  projectId,
  totalFeatures,
}) => {
  // Lists an existing server-side key only; nothing is created from here.
  const serverSideKey = useServerSideKey(environmentId, { create: false })
  const { status } = useFirstEvaluation({ environmentKey: environmentId })
  // Getting started links here with #sdk-setup; the section renders after the
  // list, so the browser's own jump to the hash misses it.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (window.location.hash !== `#${SDK_SETUP_ID}`) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)')
      .matches
    ref.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
  }, [])
  return (
    <div
      ref={ref}
      id={SDK_SETUP_ID}
      className='features-sdk-integration mt-5 pb-4'
    >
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
        <ConnectPanel
          environmentKey={environmentId}
          featureName={featureName}
          codeLayout='chips'
          serverSideKey={serverSideKey}
          codeExtraStep={(lang) => (
            <OfflineStep
              lang={lang}
              environmentKey={environmentId}
              projectId={projectId}
            />
          )}
          aiFooter={
            Utils.hasIntegration('mcp') && <McpStep projectId={projectId} />
          }
        />
        {/* Shows once the environment is connected (try_it flag on), so a
          test call can't stand in for the app's first evaluation. */}
        <TryIt
          heading='See what your app gets'
          title='Calls the API with this environment’s key and shows what your app gets.'
          environmentId={environmentId}
          totalFeatures={totalFeatures}
          ready={status === 'connected'}
        />
      </ContentCard>
    </div>
  )
}
