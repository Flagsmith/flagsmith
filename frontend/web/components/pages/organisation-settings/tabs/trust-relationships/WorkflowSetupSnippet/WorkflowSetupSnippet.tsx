import React, { FC, useMemo } from 'react'
import CodeCard from 'components/connect/CodeCard'
import Project from 'common/project'

const SAAS_API_URL = 'https://api.flagsmith.com'

// The CLI defaults to the SaaS API, so the snippet only needs an explicit
// api-url on other instances. It takes the base URL without /api/v1, which
// the CLI appends itself.
export const getNonDefaultApiUrl = (): string | undefined => {
  // Project.api can be relative, e.g. /api/v1/
  const resolved = new URL(Project.api, window.location.origin)
  const apiUrl = resolved.href.replace(/\/api\/v1\/?$/, '')
  return apiUrl === SAAS_API_URL ? undefined : apiUrl
}

// Exchanged tokens must carry the API's base URL as their audience. On a
// self-hosted instance this is the API's `FLAGSMITH_API_URL`, which should
// match the URL the dashboard uses.
export const getTokenAudience = (): string =>
  getNonDefaultApiUrl() || SAAS_API_URL

type WorkflowSetupSnippetProps = {
  organisationId: number
  environment?: string
}

const WorkflowSetupSnippet: FC<WorkflowSetupSnippetProps> = ({
  environment,
  organisationId,
}) => {
  const code = useMemo(() => {
    const lines = ['jobs:', '  flagsmith:', '    runs-on: ubuntu-latest']
    if (environment) {
      lines.push(`    environment: ${environment}`)
    }
    lines.push(
      '    permissions:',
      '      id-token: write',
      '    steps:',
      '      - uses: Flagsmith/setup-cli@v1',
      '        with:',
      `          organisation: ${organisationId}`,
    )
    const apiUrl = getNonDefaultApiUrl()
    if (apiUrl) {
      lines.push(`          api-url: ${apiUrl}`)
    }
    return lines.join('\n')
  }, [environment, organisationId])

  return (
    <div className='mt-3'>
      <CodeCard
        code={code}
        language='yaml'
        copyLabel='Copy workflow setup'
        headerLeft={<strong className='fs-small'>Workflow setup</strong>}
      />
    </div>
  )
}

export default WorkflowSetupSnippet
