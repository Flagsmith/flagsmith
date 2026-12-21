import { getNextStepPath } from 'components/connect/nextSteps'

describe('getNextStepPath', () => {
  const target = { environmentKey: 'env', projectId: 1 }
  it.each`
    step               | featureId    | expected
    ${'experiment'}    | ${undefined} | ${'/project/1/environment/env/experiments'}
    ${'experiment'}    | ${7}         | ${'/project/1/environment/env/experiments'}
    ${'rollout'}       | ${7}         | ${'/project/1/environment/env/features?feature=7&tab=segment-overrides'}
    ${'remote-config'} | ${7}         | ${'/project/1/environment/env/features?feature=7&tab=value'}
    ${'rollout'}       | ${undefined} | ${null}
    ${'remote-config'} | ${null}      | ${null}
  `(
    '$step with flag $featureId → $expected',
    ({ expected, featureId, step }) => {
      expect(getNextStepPath({ ...target, featureId, step })).toBe(expected)
    },
  )
})
