import AsyncStorage from 'common/utils/asyncStorage'
import Loader from './Loader'
import { useSession } from 'common/account/useSession'
import React, { FC, ReactNode, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { skipToken } from '@reduxjs/toolkit/query'
import { setSelectedProjectId } from 'common/selectedProjectSlice'
import { useGetProjectQuery } from 'common/services/useProject'
import { useGetEnvironmentsQuery } from 'common/services/useEnvironment'
import { useCurrentProjectId } from 'common/hooks/useCurrentProject'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'

type CurrentProjectGateProps = {
  projectId: number | undefined
  children: ReactNode
}

// Scopes the app to the project in the route: selects it, keeps its project and
// environments subscribed in RTK, and holds the page until both have loaded.
const CurrentProjectGate: FC<CurrentProjectGateProps> = ({
  children,
  projectId,
}) => {
  const { selectOrganisation } = useSession()
  const dispatch = useDispatch()
  const selectedId = useCurrentProjectId()
  const organisation = useCurrentOrganisation()
  const project = useGetProjectQuery(projectId ? { id: projectId } : skipToken)
  const environments = useGetEnvironmentsQuery(
    projectId ? { projectId } : skipToken,
  )

  useEffect(() => {
    dispatch(setSelectedProjectId(projectId))
  }, [dispatch, projectId])

  // A project link from another organisation switches the organisation too.
  const projectOrganisation = project.data?.organisation
  useEffect(() => {
    if (projectOrganisation && projectOrganisation !== organisation?.id) {
      selectOrganisation(projectOrganisation)
    }
  }, [selectOrganisation, projectOrganisation, organisation?.id])

  const failed = project.isError || environments.isError
  useEffect(() => {
    if (failed) {
      AsyncStorage.removeItem('lastEnv')
      document.location.href = '/404?entity=project'
    }
  }, [failed])

  if (
    projectId &&
    (selectedId !== projectId || !project.data || !environments.data)
  ) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }
  return <>{children}</>
}

export default CurrentProjectGate
