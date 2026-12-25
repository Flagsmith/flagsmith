import React, { FC, useEffect } from 'react'
import { useHistory, useParams } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import Loader from 'components/Loader'
import { useGetIdentitiesQuery } from 'common/services/useIdentity'
import { useGetProjectQuery } from 'common/services/useProject'

type IdentityIdPageParams = {
  environmentId: string
  identity: string
  projectId: string
}

// Opens an identity from its identifier by looking up its id
const IdentityIdPage: FC = () => {
  const history = useHistory()
  const { environmentId, identity, projectId } =
    useParams<IdentityIdPageParams>()
  const { data: project, isError: projectError } = useGetProjectQuery({
    id: parseInt(projectId),
  })
  const { data: identities, isError: identitiesError } = useGetIdentitiesQuery(
    project
      ? {
          environmentId,
          isEdge: !!project.use_edge_identities,
          page: 1,
          q: `"${identity}"`,
        }
      : skipToken,
  )

  useEffect(() => {
    const identitiesUrl = `/project/${projectId}/environment/${environmentId}/identities/`
    if (projectError || identitiesError) {
      history.replace(identitiesUrl)
      return
    }
    if (!identities) return
    const match = identities.results[0]
    history.replace(
      match ? `${identitiesUrl}${identity}/${match.id}` : identitiesUrl,
    )
  }, [
    environmentId,
    history,
    identities,
    identitiesError,
    identity,
    projectError,
    projectId,
  ])

  return (
    <div className='app-container'>
      <div className='text-center'>
        <Loader />
      </div>
    </div>
  )
}

export default IdentityIdPage
