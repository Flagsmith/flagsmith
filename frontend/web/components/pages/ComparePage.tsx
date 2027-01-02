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
        <TabItem className='mt-4' tabLabel='Environments'>
          <CompareEnvironments projectId={`${projectId}`} />
        </TabItem>
        <TabItem className='mt-4' tabLabel='Feature Values'>
          <CompareFeatures projectId={`${projectId}`} />
        </TabItem>
        <TabItem className='mt-4' tabLabel='Identities'>
          <CompareIdentities projectId={`${projectId}`} />
        </TabItem>
      </Tabs>
    </div>
  )
}

export default ComparePage
