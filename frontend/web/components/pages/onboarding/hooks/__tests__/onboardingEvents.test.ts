import {
  elapsedMs,
  setupFailedExtra,
  setupFinishedExtra,
  skippedExtra,
} from 'components/pages/onboarding/hooks/onboardingEvents'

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

describe('skippedExtra', () => {
  const progress = {
    connected: false,
    installCopied: true,
    promptCopied: false,
    snippetCopied: true,
  }

  it('carries what the user had done and the time since the page was ready', () => {
    expect(skippedExtra(progress, 1000, 3500.4)).toEqual({
      connected: false,
      install_copied: true,
      ms_on_page: 2500,
      prompt_copied: false,
      snippet_copied: true,
    })
  })

  it('has no time on page if the page never became ready', () => {
    expect(skippedExtra(progress, null, 3500).ms_on_page).toBeNull()
  })
})
