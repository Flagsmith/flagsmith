import React, { FC } from 'react'
import TabItem from 'components/navigation/TabMenu/TabItem'
import Tabs from 'components/navigation/TabMenu/Tabs'
import CompareEnvironments from 'components/CompareEnvironments'
import CompareFeatures from 'components/CompareFeatures'
import ConfigProvider from 'common/providers/ConfigProvider'
import CompareIdentities from 'components/CompareIdentities'
import PageTitle from 'components/PageTitle'
import { useRouteContext } from 'components/providers/RouteContext'

const ComparePage: FC = () => {
  const { environmentId, projectId } = useRouteContext()
  // The route always has a project.
  if (!projectId) return null

  return (
    <div className='app-container container'>
      <PageTitle className='mb-2' title={'Compare'}>
        Compare data across your environments, features and identities.
      </PageTitle>
      <Tabs className='mt-0' urlParam='tab'>
        <TabItem tabLabel='Environments'>
          <div className='mt-4'>
            <CompareEnvironments
              projectId={`${projectId}`}
              environmentId={environmentId}
            />
          </div>
        </TabItem>
        <TabItem tabLabel='Feature Values'>
          <div className='mt-4'>
            <CompareFeatures projectId={projectId} />
          </div>
        </TabItem>
        <TabItem tabLabel='Identities'>
          <div className='mt-4'>
            <CompareIdentities
              // No environment in the project compare route: the tab picks one.
              environmentId={environmentId ?? ''}
              projectId={`${projectId}`}
            />
          </div>
        </TabItem>
      </Tabs>
    </div>
  )
}

ComparePage.displayName = 'ComparePage'

export default ConfigProvider(ComparePage)
