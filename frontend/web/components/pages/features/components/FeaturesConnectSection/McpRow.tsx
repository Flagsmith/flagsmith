import { FC } from 'react'
import Button from 'components/base/forms/Button'
import { BodyText } from 'components/base/typography'
import { openIntegrationModal } from 'components/integrations/openIntegrationModal'

type McpRowProps = {
  projectId: number
}

// Managing flags with an agent, a different job from connecting the app.
const McpRow: FC<McpRowProps> = ({ projectId }) => (
  <div className='d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 border border-default rounded-lg bg-surface-default'>
    <div className='d-flex flex-column mx-0 gap-1'>
      <BodyText weight='semibold' className='text-default'>
        Manage flags with AI
      </BodyText>
      <BodyText size='sm' muted>
        Use our MCP server in Claude Code, Cursor, VS Code and more to manage
        flags, segments and releases.
      </BodyText>
    </div>
    <Button
      size='small'
      variant='outline'
      onClick={() =>
        openIntegrationModal('mcp', { projectId: String(projectId) })
      }
    >
      Set up MCP
    </Button>
  </div>
)

export default McpRow
