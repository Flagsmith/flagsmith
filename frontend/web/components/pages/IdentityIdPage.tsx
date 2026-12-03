import Loader from 'components/Loader'
import React, { FC, useEffect } from 'react'
import { useHistory, useParams } from 'react-router-dom'
import Utils from 'common/utils/utils'
import { useGetIdentitiesQuery } from 'common/services/useIdentity'

// Resolves an identity by its identifier, then opens its page.
const IdentityIdPage: FC = () => {
  const history = useHistory()
  const { environmentId, identity, projectId } = useParams<{
    environmentId: string
    identity: string
    projectId: string
  }>()
  const { data, isError } = useGetIdentitiesQuery({
    environmentId,
    isEdge: Utils.getIsEdge(),
    // Quoted for an exact match.
    q: `"${identity}"`,
  })

  useEffect(() => {
    if (!data && !isError) return
    const user = data?.results?.[0]
    const base = `/project/${projectId}/environment/${environmentId}/identities/`
    history.replace(
      user ? `${base}${identity}/${user.identity_uuid || user.id}` : base,
    )
  }, [data, environmentId, history, identity, isError, projectId])

  return (
    <div className='app-container'>
      <div className='text-center'>
        <Loader />
      </div>
    </div>
  )
}

export default IdentityIdPage
