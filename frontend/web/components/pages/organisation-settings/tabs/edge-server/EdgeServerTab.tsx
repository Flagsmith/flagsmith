import { FC } from 'react'
import { useGetEdgeServerKeysQuery } from 'common/services/useEdgeServerKey'
import Button from 'components/base/forms/Button'
import EmptyState from 'components/EmptyState'
import Loader from 'components/Loader'
import PageTitle from 'components/PageTitle'
import ConnectEdgeServerPanel from './ConnectEdgeServerPanel'
import EdgeServerKeyModal from './EdgeServerKeyModal'
import EdgeServerKeysTable from './EdgeServerKeysTable'

type EdgeServerTabProps = {
  organisationId: number
}

const EdgeServerTab: FC<EdgeServerTabProps> = ({ organisationId }) => {
  const {
    currentData: edgeServerKeys,
    error,
    refetch,
  } = useGetEdgeServerKeysQuery({ organisation_id: organisationId })

  const createKey = () =>
    openModal(
      'New Edge Server key',
      <EdgeServerKeyModal organisationId={organisationId} />,
      'p-0 side-modal',
    )

  const renderKeys = () => {
    if (!edgeServerKeys) {
      return error ? (
        <EmptyState
          status='error'
          title='Could not load Edge Server keys'
          onRetry={refetch}
        />
      ) : (
        <div className='text-center'>
          <Loader />
        </div>
      )
    }
    if (!edgeServerKeys.length) {
      return (
        <EmptyState
          icon='lock'
          title='No Edge Server keys'
          description='Create a key to connect your first Edge Server.'
        />
      )
    }
    return (
      <EdgeServerKeysTable
        edgeServerKeys={edgeServerKeys}
        organisationId={organisationId}
      />
    )
  }

  return (
    <div className='mt-4'>
      <PageTitle
        level={2}
        title='Edge Server keys'
        cta={<Button onClick={createKey}>Create Key</Button>}
      >
        Each Edge Server uses a key to fetch your environments and report usage.
      </PageTitle>
      {renderKeys()}
      <ConnectEdgeServerPanel />
    </div>
  )
}

export default EdgeServerTab
