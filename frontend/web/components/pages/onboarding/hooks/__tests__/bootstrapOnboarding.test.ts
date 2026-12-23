import * as Sentry from '@sentry/browser'
import { getStore } from 'common/store'
import { getEnvironments } from 'common/services/useEnvironment'
import { bootstrapOnboarding } from 'components/pages/onboarding/hooks/bootstrapOnboarding'
import { createOnboardingFlag } from 'components/pages/onboarding/hooks/createOnboardingFlag'

// Every dispatch is logged by name, so the tests can check the order.
const mockLog: string[] = []
let mockResponses: Record<string, () => Promise<unknown>> = {}
const mockStore = {
  dispatch: (action: { name: string }) => {
    mockLog.push(action.name)
    const respond = mockResponses[action.name]
    const result = respond ? respond() : Promise.resolve(undefined)
    return { unwrap: () => result }
  },
}

function mockEndpoint(name: string) {
  return { initiate: () => ({ name }) }
}

jest.mock('common/store', () => ({ getStore: () => mockStore }))
jest.mock('@sentry/browser', () => ({ captureException: jest.fn() }))
jest.mock('common/dispatcher/app-actions', () => ({
  __esModule: true,
  default: { refreshOrganisation: jest.fn(), selectOrganisation: jest.fn() },
}))
jest.mock('project/api', () => ({
  __esModule: true,
  default: { trackEvent: jest.fn() },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: { events: {} },
}))
jest.mock('common/services/useOrganisation', () => ({
  organisationService: {
    util: { invalidateTags: () => ({ name: 'invalidateOrganisations' }) },
  },
}))
jest.mock('common/services/useProject', () => ({
  projectService: {
    endpoints: {
      createProject: mockEndpoint('createProject'),
      getProjects: mockEndpoint('getProjects'),
    },
  },
}))
jest.mock('common/services/useEnvironment', () => ({
  environmentService: {
    endpoints: {
      createEnvironment: {
        initiate: ({ name }: { name: string }) => ({ name: `create ${name}` }),
      },
    },
  },
  getEnvironments: jest.fn(),
}))
jest.mock('common/services/useTag', () => ({
  tagService: {
    endpoints: {
      createTag: mockEndpoint('createTag'),
      getTags: mockEndpoint('getTags'),
    },
  },
}))
jest.mock('common/services/useProjectFlag', () => ({
  projectFlagService: {
    endpoints: {
      getProjectFlags: mockEndpoint('getProjectFlags'),
      updateProjectFlag: mockEndpoint('updateProjectFlag'),
    },
  },
}))
jest.mock(
  'components/pages/onboarding/hooks/createOrganisationViaAccountStore',
  () => ({
    createOrganisationViaAccountStore: () => Promise.resolve(1),
  }),
)
jest.mock('components/pages/onboarding/hooks/createOnboardingFlag', () => ({
  createOnboardingFlag: jest.fn(() => {
    mockLog.push('createFlag')
    return Promise.resolve({ id: 7, name: 'show_demo_button', tags: [9] })
  }),
  ensureOnboardingVariation: jest.fn(() => Promise.resolve()),
}))

const defaults = { orgName: 'Acme', projectName: 'Web' }
const project = { id: 2, name: 'Web' }
const development = { id: 5, name: 'Development' }
const production = { id: 6, name: 'Production' }
const flushPromises = () => new Promise((resolve) => setImmediate(resolve))

beforeEach(() => {
  mockLog.length = 0
  mockResponses = {
    'create Development': () => Promise.resolve(development),
    'create Production': () => Promise.resolve(production),
    createProject: () => Promise.resolve(project),
    createTag: () => Promise.resolve({ id: 9, label: 'Onboarding' }),
  }
})

describe('bootstrapOnboarding for a new organisation', () => {
  it('creates Development and the tag, then the flag, then Production', async () => {
    const result = await bootstrapOnboarding(getStore(), { defaults })

    expect(mockLog).toEqual([
      'invalidateOrganisations',
      'createProject',
      'create Development',
      'createTag',
      'createFlag',
      'create Production',
    ])
    expect(createOnboardingFlag).toHaveBeenCalledWith(mockStore, {
      name: 'show_demo_button',
      projectId: 2,
      tags: [9],
    })
    expect(result.environment).toEqual(development)
    expect(result.createdProject).toBe(true)
  })

  it('starts Development and the tag before either finishes, and returns before Production', async () => {
    let finishDevelopment = (_: unknown) => {}
    let finishTag = (_: unknown) => {}
    mockResponses['create Development'] = () =>
      new Promise((resolve) => (finishDevelopment = resolve))
    mockResponses.createTag = () =>
      new Promise((resolve) => (finishTag = resolve))
    mockResponses['create Production'] = () => new Promise(() => {})

    const bootstrap = bootstrapOnboarding(getStore(), { defaults })
    await flushPromises()

    expect(mockLog).toContain('create Development')
    expect(mockLog).toContain('createTag')
    expect(mockLog).not.toContain('createFlag')

    finishDevelopment(development)
    finishTag({ id: 9, label: 'Onboarding' })
    const result = await bootstrap

    expect(mockLog).toContain('create Production')
    expect(result.environment).toEqual(development)
  })

  it('still finishes when Production fails, and reports it', async () => {
    const error = new Error('Production failed')
    mockResponses['create Production'] = () => Promise.reject(error)

    const result = await bootstrapOnboarding(getStore(), { defaults })
    await flushPromises()

    expect(result.environment).toEqual(development)
    expect(Sentry.captureException).toHaveBeenCalledWith(error)
  })

  it('creates the flag untagged when the tag fails', async () => {
    mockResponses.createTag = () => Promise.reject(new Error('Tag failed'))

    await bootstrapOnboarding(getStore(), { defaults })

    expect(createOnboardingFlag).toHaveBeenCalledWith(mockStore, {
      name: 'show_demo_button',
      projectId: 2,
      tags: undefined,
    })
  })
})

describe('bootstrapOnboarding for an existing project', () => {
  it('creates Development rather than use Production', async () => {
    mockResponses.getProjects = () => Promise.resolve([project])
    mockResponses.getProjectFlags = () =>
      Promise.resolve({
        results: [{ id: 7, name: 'show_demo_button', tags: [9] }],
      })
    mockResponses.getTags = () =>
      Promise.resolve([{ id: 9, label: 'Onboarding' }])
    jest
      .mocked(getEnvironments)
      .mockResolvedValue({ data: { results: [production] } })

    const result = await bootstrapOnboarding(getStore(), {
      defaults,
      existingOrg: { id: 1, name: 'Acme' },
    })

    expect(result.environment).toEqual(development)
    expect(mockLog).toContain('create Development')
    expect(mockLog).not.toContain('create Production')
    expect(result.createdProject).toBe(false)
  })
})

describe('bootstrapOnboarding for an existing organisation without a project', () => {
  it('sets up a new project', async () => {
    mockResponses.getProjects = () => Promise.resolve([])

    const result = await bootstrapOnboarding(getStore(), {
      defaults,
      existingOrg: { id: 1, name: 'Acme' },
    })

    expect(mockLog).toContain('createProject')
    expect(result.createdProject).toBe(true)
  })
})

describe('bootstrapOnboarding for a preview', () => {
  const existingOrg = { id: 1, name: 'Acme' }
  const previewEnvironment = { id: 8, name: 'Onboarding preview' }

  beforeEach(() => {
    mockResponses.getProjects = () => Promise.resolve([project])
    mockResponses.getProjectFlags = () =>
      Promise.resolve({
        results: [{ id: 7, name: 'show_demo_button', tags: [9] }],
      })
    mockResponses.getTags = () =>
      Promise.resolve([{ id: 9, label: 'Onboarding' }])
    mockResponses['create Onboarding preview 2026-12-23 11:51'] = () =>
      Promise.resolve(previewEnvironment)
    jest.useFakeTimers({ now: new Date('2026-12-23T11:51:30Z') })
  })

  afterEach(() => jest.useRealTimers())

  it('creates its own environment in the existing project', async () => {
    jest
      .mocked(getEnvironments)
      .mockResolvedValue({ data: { results: [development] } })

    const result = await bootstrapOnboarding(getStore(), {
      defaults,
      existingOrg,
      preview: 'new',
    })

    expect(mockLog).not.toContain('createProject')
    expect(mockLog).toContain('create Onboarding preview 2026-12-23 11:51')
    expect(result.environment).toEqual(previewEnvironment)
  })

  it('resumes its environment on reload', async () => {
    jest.mocked(getEnvironments).mockResolvedValue({
      data: { results: [development, previewEnvironment] },
    })

    const result = await bootstrapOnboarding(getStore(), {
      defaults,
      existingOrg,
      preview: { environmentId: 8 },
    })

    expect(mockLog).not.toContain('create Onboarding preview 2026-12-23 11:51')
    expect(result.environment).toEqual(previewEnvironment)
  })

  it('starts again when its environment was deleted', async () => {
    jest
      .mocked(getEnvironments)
      .mockResolvedValue({ data: { results: [development] } })

    const result = await bootstrapOnboarding(getStore(), {
      defaults,
      existingOrg,
      preview: { environmentId: 8 },
    })

    expect(mockLog).toContain('create Onboarding preview 2026-12-23 11:51')
    expect(result.environment).toEqual(previewEnvironment)
  })
})
