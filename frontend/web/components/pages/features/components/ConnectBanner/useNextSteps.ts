import { useHistory } from 'react-router-dom'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import { useGetProfileQuery } from 'common/services/useProfile'
import Utils from 'common/utils/utils'
import { NextStep, getNextStepPath } from 'components/connect/nextSteps'
import openRolloutQuest from 'components/pages/onboarding/OnboardingRolloutQuest/openRolloutQuest'
import { trackConnectBannerAction } from './tracking'

type NextStepsArgs = {
  environmentKey: string
  projectId: number
  featureId?: number
  featureName?: string
}

// Where each "what next" chip goes. Same as onboarding: Gradual rollout opens
// the rollout guide first, behind the same flag.
export const useNextSteps = ({
  environmentKey,
  featureId,
  featureName,
  projectId,
}: NextStepsArgs) => {
  const history = useHistory()
  const organisation = useSelectedOrganisation()
  const { data: profile } = useGetProfileQuery({})
  const pathFor = (step: NextStep) =>
    getNextStepPath({ environmentKey, featureId, projectId, step })

  return {
    canOpen: (step: NextStep) => pathFor(step) !== null,
    onNextStep: (step: NextStep) => {
      const path = pathFor(step)
      if (!path) return
      trackConnectBannerAction('next_step', step)
      // Read on click: hasFeature counts an evaluation.
      if (
        step === 'rollout' &&
        featureName &&
        Utils.getFlagsmithHasFeature('onboarding_rollout_quest')
      ) {
        openRolloutQuest({
          diagnosticIds: {
            environment_key: environmentKey,
            project_id: projectId,
          },
          featureName,
          onContinue: () => history.push(path),
          who: { email: profile?.email, organisation: organisation?.name },
        })
        return
      }
      history.push(path)
    },
  }
}
