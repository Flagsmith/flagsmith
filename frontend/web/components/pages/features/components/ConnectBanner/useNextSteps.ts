import { useHistory } from 'react-router-dom'
import { NextStep, getNextStepPath } from 'components/connect/nextSteps'
import { trackConnectBannerAction } from './tracking'

type NextStepsArgs = {
  environmentKey: string
  projectId: number
  featureId?: number
}

// Where each "what next" chip goes.
export const useNextSteps = ({
  environmentKey,
  featureId,
  projectId,
}: NextStepsArgs) => {
  const history = useHistory()
  const pathFor = (step: NextStep) =>
    getNextStepPath({ environmentKey, featureId, projectId, step })

  return {
    canOpen: (step: NextStep) => pathFor(step) !== null,
    onNextStep: (step: NextStep) => {
      const path = pathFor(step)
      if (!path) return
      trackConnectBannerAction('next_step', step)
      history.push(path)
    },
  }
}
