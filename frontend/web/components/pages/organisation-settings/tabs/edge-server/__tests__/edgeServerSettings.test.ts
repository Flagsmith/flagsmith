import {
  getEdgeServerApiUrl,
  getEdgeServerSettingsSnippets,
} from 'components/pages/organisation-settings/tabs/edge-server/edgeServerSettings'

describe('getEdgeServerApiUrl', () => {
  it.each([
    [
      'the API is on its own host',
      'https://api.example.com/api/v1/',
      'https://api.example.com/api/v1',
    ],
    [
      'the API is served from the dashboard host',
      '/api/v1/',
      'https://flagsmith.example.com/api/v1',
    ],
    [
      'the configured address has no trailing slash',
      'https://api.example.com/api/v1',
      'https://api.example.com/api/v1',
    ],
  ])(
    'returns a full address without a trailing slash when %s',
    (_, dashboardApiUrl, expected) => {
      // Given
      const dashboardOrigin = 'https://flagsmith.example.com'

      // When
      const apiUrl = getEdgeServerApiUrl(dashboardApiUrl, dashboardOrigin)

      // Then
      expect(apiUrl).toBe(expected)
    },
  )
})

describe('getEdgeServerSettingsSnippets', () => {
  it('names the settings as Edge Server reads them from config.json', () => {
    // Given
    const apiUrl = 'https://flagsmith.example.com/api/v1'

    // When
    const [configFile] = getEdgeServerSettingsSnippets(apiUrl)

    // Then
    expect(configFile.label).toBe('config.json')
    expect(JSON.parse(configFile.code)).toEqual({
      api_url: 'https://flagsmith.example.com/api/v1',
      proxy_key: 'YOUR_KEY',
    })
  })

  it('names the settings as Edge Server reads them from the environment', () => {
    // Given
    const apiUrl = 'https://flagsmith.example.com/api/v1'

    // When
    const [, environment] = getEdgeServerSettingsSnippets(apiUrl)

    // Then
    expect(environment.label).toBe('Environment')
    expect(environment.code.split('\n')).toEqual([
      'API_URL=https://flagsmith.example.com/api/v1',
      'PROXY_KEY=YOUR_KEY',
    ])
  })
})
