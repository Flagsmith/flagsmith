import {
  elapsedMs,
  setupFailedExtra,
  setupFinishedExtra,
} from 'components/pages/onboarding/hooks/setupTracking'

describe('elapsedMs', () => {
  it.each([
    [1000, 4400.4, 3400],
    [1000, 4400.6, 3401],
    [500, 500, 0],
  ])('from %p to %p is %p', (since, now, expected) => {
    expect(elapsedMs(since, now)).toBe(expected)
  })
})

describe('setupFinishedExtra', () => {
  it('carries the ids, duration and whether the organisation is new', () => {
    expect(
      setupFinishedExtra(
        { environmentId: 3, organisationId: 1, projectId: 2 },
        true,
        3400,
      ),
    ).toEqual({
      duration_ms: 3400,
      environment_id: 3,
      new_organisation: true,
      organisation_id: 1,
      project_id: 2,
    })
  })
})

describe('setupFailedExtra', () => {
  it('carries the duration and whether the organisation is new', () => {
    expect(setupFailedExtra(false, 1200)).toEqual({
      duration_ms: 1200,
      new_organisation: false,
    })
  })
})
