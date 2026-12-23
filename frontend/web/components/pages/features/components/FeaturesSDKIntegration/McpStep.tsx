import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import { BodyText } from 'components/base/typography'
import { openIntegrationModal } from 'components/integrations/openIntegrationModal'

type McpStepProps = {
  projectId: number
}

// After the prompt: with our MCP server the agent can also create and change
// flags later. The prompt works without it.
const McpStep: FC<McpStepProps> = ({ projectId }) => (
  <div className='d-flex flex-wrap align-items-center justify-content-between gap-3'>
    <div className='d-flex flex-column gap-1'>
      <BodyText weight='semibold' className='text-default'>
        Optional: let your agent manage flags too
      </BodyText>
      <BodyText size='sm' muted>
        Add the Flagsmith MCP and it can create and change flags for you.
      </BodyText>
    </div>
    <Button
      size='small'
      theme='outline'
      onClick={() =>
        openIntegrationModal('mcp', { projectId: String(projectId) })
      }
    >
      Set up the MCP
    </Button>
  </div>
)

export default McpStep
