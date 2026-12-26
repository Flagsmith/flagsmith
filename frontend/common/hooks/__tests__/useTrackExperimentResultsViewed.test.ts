import API from 'project/api'
import { useTrackExperimentResultsViewed } from 'common/hooks/useTrackExperimentResultsViewed'
import { Experiment, ExperimentStatus } from 'common/types/responses'

jest.mock('react', () => ({ useEffect: (effect: () => void) => effect() }))
jest.mock('project/api', () => ({
  __esModule: true,
  default: { trackEvent: jest.fn() },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: {
    events: {
      VIEW_EXPERIMENT_RESULTS: (experiment_id: number, feature_id: number) => ({
        category: 'Experiments',
        event: 'Experiment results viewed',
        extra: { experiment_id, feature_id },
      }),
    },
  },
}))

describe('useTrackExperimentResultsViewed', () => {
  it.each<ExperimentStatus>(['running', 'paused', 'completed'])(
    'records that the results of a %s experiment were checked',
    (status) => {
      // Given
      const experiment = { feature: { id: 2 }, id: 1, status } as Experiment

      // When
      useTrackExperimentResultsViewed(experiment)

      // Then
      expect(API.trackEvent).toHaveBeenCalledTimes(1)
      expect(API.trackEvent).toHaveBeenCalledWith({
        category: 'Experiments',
        event: 'Experiment results viewed',
        extra: { experiment_id: 1, feature_id: 2 },
      })
    },
  )

  it('records nothing for an experiment that has not started', () => {
    // Given
    const experiment = {
      feature: { id: 2 },
      id: 1,
      status: 'created',
    } as Experiment

    // When
    useTrackExperimentResultsViewed(experiment)

    // Then
    expect(API.trackEvent).not.toHaveBeenCalled()
  })

  it('records nothing while the experiment is loading', () => {
    // Given / When
    useTrackExperimentResultsViewed(undefined)

    // Then
    expect(API.trackEvent).not.toHaveBeenCalled()
  })
})
