import React, { FC, useId, useMemo, useState } from 'react'
import FieldLabel from 'components/base/forms/FieldLabel'
import CodeCard from 'components/connect/CodeCard'
import Link from 'components/base/link'
import Row from 'components/base/grid/Row'
import Switch from 'components/Switch'
import Project from 'common/project'

const SAAS_API_URL = 'https://api.flagsmith.com'
const CLI_QUICKSTART_URL =
  'https://docs.flagsmith.com/integrating-with-flagsmith/CLI#quickstart'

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
  // The repository's `owner/name`, when known.
  repository?: string
}

const WorkflowSetupSnippet: FC<WorkflowSetupSnippetProps> = ({
  environment,
  organisationId,
  repository,
}) => {
  // With a committed flagsmith.json, setup-cli reads the organisation from it
  // after checkout, and later steps also get the project and environment.
  const [hasConfig, setHasConfig] = useState(true)
  const hasConfigId = useId()

  const code = useMemo(() => {
    const lines = ['jobs:', '  flagsmith:', '    runs-on: ubuntu-latest']
    if (environment) {
      lines.push(`    environment: ${environment}`)
    }
    // Listing permissions sets the rest to none, and checkout needs contents.
    lines.push('    permissions:', '      id-token: write')
    if (hasConfig) {
      lines.push('      contents: read')
    }
    lines.push('    steps:')
    if (hasConfig) {
      lines.push('      - uses: actions/checkout@v7')
    }
    lines.push('      - uses: Flagsmith/setup-cli@v1')
    const inputs = hasConfig ? [] : [`organisation: ${organisationId}`]
    const apiUrl = getNonDefaultApiUrl()
    if (apiUrl) {
      inputs.push(`api-url: ${apiUrl}`)
    }
    if (inputs.length) {
      lines.push(
        '        with:',
        ...inputs.map((input) => `          ${input}`),
      )
    }
    return lines.join('\n')
  }, [environment, hasConfig, organisationId])

  return (
    <div className='mt-3'>
      <FieldLabel>Workflow setup</FieldLabel>
      <CodeCard
        code={code}
        language='yaml'
        copyLabel='Copy workflow setup'
        headerLeft={
          <Row className='gap-2'>
            <FieldLabel htmlFor={hasConfigId} className='mb-0'>
              {/* One element: the label lays out its children in a row. */}
              <span>
                {repository || 'Your repository'} has flagsmith.json (
                <Link href={CLI_QUICKSTART_URL} target='_blank'>
                  docs
                </Link>
                )
              </span>
            </FieldLabel>
            <Switch
              id={hasConfigId}
              checked={hasConfig}
              onChange={setHasConfig}
            />
          </Row>
        }
      />
    </div>
  )
}

export default WorkflowSetupSnippet
