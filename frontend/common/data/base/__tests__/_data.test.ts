import data from 'common/data/base/_data'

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

  it('does not send the browser identity to other hosts', async () => {
    // Given
    const url = 'https://external.example.com/data.json'

    // When
    await data._request('get', url)

    // Then
    expect(fetchMock.mock.calls[0][1].headers.baggage).toBeUndefined()
  })
})
