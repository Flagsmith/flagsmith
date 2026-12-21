import React, { FC } from 'react'
import { useHistory } from 'react-router-dom'
import Accordion from 'components/base/Accordion'
import Chip from 'components/base/Chip'
import Icon from 'components/icons/Icon'
import { colorIconSuccess, colorIconWarning } from 'common/theme/tokens'
import { FALLBACK_FEATURE_NAME } from 'components/pages/features/components/connectDefaults'
import { NextStep, getNextStepPath } from 'components/connect/nextSteps'
import { getConnectBannerTone } from './connectBannerState'
import ConnectedBody from './ConnectedBody'
import WaitingBody from './WaitingBody'
import { scrollToSection } from './scrollToSection'
import { trackConnectBannerAction } from './tracking'
import { useConnectBanner } from './useConnectBanner'
import { useTrackBannerView } from './useTrackBannerView'

// FeaturesPage gives the list this id.
const FEATURES_LIST_ID = 'features-list'

type ConnectBannerProps = {
  environmentKey: string
  projectId: number
  // A flag of this project, for the AI prompt and the next steps.
  featureId?: number
  featureName?: string
}

// Asks single_page users for a first evaluation after they leave onboarding,
// then shows what the flag can do next until they dismiss it.
const ConnectBanner: FC<ConnectBannerProps> = ({
  environmentKey,
  featureId,
  featureName = FALLBACK_FEATURE_NAME,
  projectId,
}) => {
  const history = useHistory()
  const { collapsed, dismiss, justEvaluated, setCollapsed, status } =
    useConnectBanner(environmentKey)
  useTrackBannerView(status)

  if (status === 'none') return null

  const connected = status === 'connected'
  const pathFor = (step: NextStep) =>
    getNextStepPath({ environmentKey, featureId, projectId, step })

  const onNextStep = (step: NextStep) => {
    const path = pathFor(step)
    if (!path) return
    trackConnectBannerAction('next_step', step)
    history.push(path)
  }

  const onFlip = () => {
    trackConnectBannerAction('next_step', 'flip')
    setCollapsed(true)
    scrollToSection(FEATURES_LIST_ID)
  }

  return (
    <div className='mb-4'>
      <span role='status' className='visually-hidden'>
        {connected ? 'Your app is connected to this environment.' : ''}
      </span>
      <Accordion
        variant='card'
        tone={getConnectBannerTone(status)}
        headingLevel={2}
        open={!collapsed}
        onOpenChange={(open) => {
          trackConnectBannerAction(open ? 'expand' : 'collapse')
          setCollapsed(!open)
        }}
        onDismiss={() => {
          trackConnectBannerAction('dismiss')
          dismiss()
        }}
        dismissLabel='Dismiss for this environment'
        title={
          connected ? (
            <>
              <Icon
                name='checkmark-circle'
                width={20}
                fill={colorIconSuccess}
                aria-hidden
              />
              You’re live 🎉
              {justEvaluated && (
                <Chip variant='success' size='sm'>
                  Evaluated just now
                </Chip>
              )}
            </>
          ) : (
            <>
              <Icon
                name='code'
                width={20}
                fill={colorIconWarning}
                aria-hidden
              />
              Connect your app
              <Chip variant='warning' size='sm'>
                Waiting for your first evaluation
              </Chip>
            </>
          )
        }
      >
        {connected ? (
          <ConnectedBody
            canOpen={(step) => pathFor(step) !== null}
            onFlip={onFlip}
            onNextStep={onNextStep}
          />
        ) : (
          <WaitingBody
            environmentKey={environmentKey}
            featureName={featureName}
          />
        )}
      </Accordion>
    </div>
  )
}

export default ConnectBanner
