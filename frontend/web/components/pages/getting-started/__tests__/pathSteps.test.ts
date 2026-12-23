import { getPathSteps } from 'components/pages/getting-started/pathSteps'

const base = {
  connected: false,
  environmentKey: 'env',
  featureId: 7,
  featureName: 'show_demo_button',
  projectId: 1,
}

describe('getPathSteps', () => {
  it('makes connect the next step until the app connects', () => {
    expect(getPathSteps(base).map((s) => s.state)).toEqual([
      'next',
      'todo',
      'todo',
      'todo',
      'todo',
    ])
  })

  it('moves next to flip once connected', () => {
    const steps = getPathSteps({ ...base, connected: true })
    expect(steps.map((s) => s.state)).toEqual([
      'done',
      'next',
      'todo',
      'todo',
      'todo',
    ])
    expect(steps[0].description).toBe('Your app read your flags.')
    expect(steps[1].description).toBe(
      'Turn show_demo_button on and watch your app change.',
    )
  })

  it.each`
    id                 | to
    ${'connect'}       | ${'/project/1/environment/env/features#sdk-setup'}
    ${'flip'}          | ${'/project/1/environment/env/features'}
    ${'rollout'}       | ${'/project/1/environment/env/features?feature=7&tab=segment-overrides'}
    ${'experiment'}    | ${'/project/1/environment/env/experiments'}
    ${'remote-config'} | ${'/project/1/environment/env/features?feature=7&tab=value'}
  `('$id goes to $to', ({ id, to }) => {
    expect(getPathSteps(base).find((s) => s.id === id)?.to).toBe(to)
  })

  it('has no destinations while the project is loading', () => {
    const steps = getPathSteps({ connected: false })
    expect(steps.every((s) => s.to === null)).toBe(true)
  })
})
