import React, { FC } from 'react'
import { useHistory } from 'react-router-dom'
import TabItem from 'components/navigation/TabMenu/TabItem'
import Tabs from 'components/navigation/TabMenu/Tabs'
import CompareEnvironments from 'components/CompareEnvironments'
import CompareFeatures from 'components/CompareFeatures'
import CompareIdentities from 'components/CompareIdentities'
import PageTitle from 'components/PageTitle'
import { useRouteContext } from 'components/providers/RouteContext'

const ComparePage: FC = () => {
  const history = useHistory()
  const { projectId } = useRouteContext()

  return (
    <div className='app-container container'>
      <PageTitle className='mb-2' title='Compare'>
        Compare data across your environments, features and identities.
      </PageTitle>
      <Tabs className='mt-0' urlParam='tab' history={history}>
        <TabItem tabLabel='Environments'>
          <div className='mt-4'>
            <CompareEnvironments projectId={`${projectId}`} />
          </div>
        </TabItem>
        <TabItem tabLabel='Feature Values'>
          <div className='mt-4'>
            <CompareFeatures projectId={`${projectId}`} />
          </div>
        </TabItem>
        <TabItem tabLabel='Identities'>
          <div className='mt-4'>
            <CompareIdentities projectId={`${projectId}`} />
          </div>
        </TabItem>
      </Tabs>
    </div>
  )
}

export default ComparePage
