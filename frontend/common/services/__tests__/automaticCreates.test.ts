import { configureStore } from '@reduxjs/toolkit'
import { service } from 'common/service'
import { environmentService } from 'common/services/useEnvironment'
import { projectService } from 'common/services/useProject'
import { projectFlagService } from 'common/services/useProjectFlag'
import { Req } from 'common/types/requests'

jest.mock('common/project', () => ({
  __esModule: true,
  default: { api: 'https://api.example.com/api/v1/' },
}))
jest.mock('common/utils/amplitudeBaggage', () => ({
  getAmplitudeBaggage: () => 'amplitude.device_id=device-1',
}))

// Utils pulls in the Flux stores, which Jest can't load
jest.mock('common/utils/utils', () => ({ __esModule: true, default: {} }))

const body = { name: 'show_banner' } as Req['createProjectFlag']['body']

describe.each([
  [
    'project',
    (isAutomatic?: boolean) =>
      projectService.endpoints.createProject.initiate({
        isAutomatic,
        name: 'Web',
        organisation: 1,
      }),
    { name: 'Web', organisation: 1 },
  ],
  [
    'environment',
    (isAutomatic?: boolean) =>
      environmentService.endpoints.createEnvironment.initiate({
        isAutomatic,
        name: 'Development',
        project: 2,
      }),
    { name: 'Development', project: 2 },
  ],
  [
    'feature',
    (isAutomatic?: boolean) =>
      projectFlagService.endpoints.createProjectFlag.initiate({
        body,
        isAutomatic,
        project_id: 2,
      }),
    body,
  ],
])('creating a %s', (_, create, expectedBody) => {
  it.each([
    [true, 'amplitude.device_id=device-1,flagsmith.automatic=true'],
    [undefined, 'amplitude.device_id=device-1'],
  ])('sends automatic=%s as baggage only', async (isAutomatic, baggage) => {
    // Given
    const fetchMock = jest.fn().mockResolvedValue(
      new Response('{}', {
        headers: { 'content-type': 'application/json' },
      }),
    )
    global.fetch = fetchMock
    const store = configureStore({
      middleware: (getDefault) => getDefault().concat(service.middleware),
      reducer: { [service.reducerPath]: service.reducer },
    })

    // When
    await store.dispatch(create(isAutomatic) as any)

    // Then
    const request: Request = fetchMock.mock.calls[0][0]
    expect(request.headers.get('baggage')).toBe(baggage)
    expect(await request.json()).toEqual(expectedBody)
    store.dispatch(service.util.resetApiState())
  })
})
