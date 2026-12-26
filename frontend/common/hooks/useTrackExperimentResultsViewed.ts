import { useEffect } from 'react'
import API from 'project/api'
import Constants from 'common/constants'
import { Experiment } from 'common/types/responses'

/** Tracks each time the results of a started experiment are shown. */
export const useTrackExperimentResultsViewed = (experiment?: Experiment) => {
  const experimentId = experiment?.id
  const featureId = experiment?.feature.id
  const hasStarted = !!experiment && experiment.status !== 'created'
  useEffect(() => {
    if (hasStarted && experimentId && featureId) {
      API.trackEvent(
        Constants.events.VIEW_EXPERIMENT_RESULTS(experimentId, featureId),
      )
    }
  }, [experimentId, featureId, hasStarted])
}
