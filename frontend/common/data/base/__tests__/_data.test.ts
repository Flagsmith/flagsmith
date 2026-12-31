import data from 'common/data/base/_data'
import { AUTOMATIC_BAGGAGE_HEADERS } from 'common/utils/automaticBaggage'

jest.mock('common/project', () => ({
  __esModule: true,
  default: { api: 'https://api.example.com/api/v1/' },
}))
jest.mock('common/utils/amplitudeBaggage', () => ({
  getAmplitudeBaggage: () => 'amplitude.device_id=device-1',
}))

describe('_request', () => {
  const fetchMock = jest.fn()

  beforeEach(() => {
    fetchMock.mockResolvedValue(
      new Response('{}', {
        headers: { 'content-type': 'application/json' },
        status: 200,
      }),
    )
    global.fetch = fetchMock
  })

  it('attributes Flagsmith API requests to the browser session', async () => {
    // Given
    const url = 'https://api.example.com/api/v1/users/me/'

    // When
    await data._request('get', url)

    // Then
    expect(fetchMock.mock.calls[0][1].headers.baggage).toBe(
      'amplitude.device_id=device-1',
    )
  })

  it('marks resources created on the user’s behalf', async () => {
    // Given
    const url = 'https://api.example.com/api/v1/environments/'

    // When
    await data._request('post', url, {}, AUTOMATIC_BAGGAGE_HEADERS)

    // Then
    expect(fetchMock.mock.calls[0][1].headers.baggage).toBe(
      'amplitude.device_id=device-1,flagsmith.automatic=true',
    )
  })

  it('does not send the browser identity to other hosts', async () => {
    // Given
    const url = 'https://external.example.com/data.json'

    // When
    await data._request('get', url)

    // Then
    expect(fetchMock.mock.calls[0][1].headers.baggage).toBeUndefined()
  })
})

describe('status', () => {
  const setUser = jest.fn()

  beforeEach(() => {
    setUser.mockClear()
    Object.assign(globalThis, { AppActions: { setUser } })
  })

  afterEach(() => {
    data.setToken('')
  })

  it('logs the user out on a 401 when they have a session', async () => {
    // Given
    data.setToken('token')

    const response = new Response(null, { status: 401 })

    // When
    await expect(data.status(response)).rejects.toBe(response)

    // Then
    expect(setUser).toHaveBeenCalledWith(null)
  })

  it('keeps the two-factor login going on a 401 for a wrong code', async () => {
    // Given
    data.setToken('')

    const response = new Response(null, { status: 401 })

    // When
    await expect(data.status(response)).rejects.toBe(response)

    // Then
    expect(setUser).not.toHaveBeenCalled()
  })
})
