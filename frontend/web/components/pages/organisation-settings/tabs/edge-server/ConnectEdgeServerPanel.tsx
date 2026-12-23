import { FC } from 'react'
import Project from 'common/project'
import { HeadingText } from 'components/base/typography'
import Link from 'components/base/link/Link'
import MCPSnippet from 'components/integrations/mcp/MCPSnippet'
import TabItem from 'components/navigation/TabMenu/TabItem'
import Tabs from 'components/navigation/TabMenu/Tabs'
import {
  EDGE_SERVER_DOCS_URL,
  getEdgeServerApiUrl,
  getEdgeServerSettingsSnippets,
} from './edgeServerSettings'

const ConnectEdgeServerPanel: FC = () => {
  const apiUrl = getEdgeServerApiUrl(Project.api, window.location.origin)

  return (
    <section className='mt-4 p-4 border border-default rounded-lg bg-surface-subtle'>
      <div className='row'>
        <div className='col-lg-4'>
          <HeadingText level={3} size='md' className='mb-1'>
            Connect a server
          </HeadingText>
          <p>
            Add a key to each server&apos;s settings. The full key is shown
            once, when you create it.
          </p>
          <Link href={EDGE_SERVER_DOCS_URL} target='_blank'>
            Edge Server docs
          </Link>
        </div>
        <div className='col-lg-8'>
          <Tabs uncontrolled theme='pill'>
            {getEdgeServerSettingsSnippets(apiUrl).map(
              ({ code, label, language }) => (
                <TabItem key={label} tabLabel={label}>
                  <MCPSnippet code={code} language={language} />
                </TabItem>
              ),
            )}
          </Tabs>
        </div>
      </div>
    </section>
  )
}

export default ConnectEdgeServerPanel
