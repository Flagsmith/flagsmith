export const EDGE_SERVER_DOCS_URL =
  'https://docs.flagsmith.com/deployment-self-hosting/edge-server-enterprise'

const KEY_PLACEHOLDER = 'YOUR_KEY'

export type EdgeServerSettingsSnippet = {
  code: string
  label: string
  language: string
}

export const getEdgeServerApiUrl = (
  dashboardApiUrl: string,
  dashboardOrigin: string,
): string => new URL(dashboardApiUrl, dashboardOrigin).href.replace(/\/+$/, '')

export const getEdgeServerSettingsSnippets = (
  apiUrl: string,
): EdgeServerSettingsSnippet[] => [
  {
    code: JSON.stringify(
      { api_url: apiUrl, proxy_key: KEY_PLACEHOLDER },
      null,
      2,
    ),
    label: 'config.json',
    language: 'json',
  },
  {
    code: `API_URL=${apiUrl}\nPROXY_KEY=${KEY_PLACEHOLDER}`,
    label: 'Environment',
    language: 'bash',
  },
]
