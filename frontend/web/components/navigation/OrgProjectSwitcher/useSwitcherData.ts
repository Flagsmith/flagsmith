import { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetOrganisationsQuery } from 'common/services/useOrganisation'
import { useGetProjectsQuery } from 'common/services/useProject'
import { getEnvironments } from 'common/services/useEnvironment'
import { getStore } from 'common/store'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import { useHasPermission } from 'common/providers/Permission'
import Utils from 'common/utils/utils'
import { Project } from 'common/types/responses'
import { OrganisationPermission } from 'common/types/permissions.types'

// The organisation whose projects are listed starts as the current one, and
// changes when another organisation is picked in the switcher
const useSwitcherData = (onNavigate: () => void) => {
  const history = useHistory()
  const current = useSelectedOrganisation()
  const [pickedId, setPickedId] = useState<number>()
  const organisationsQuery = useGetOrganisationsQuery({})
  const organisationId = pickedId ?? current?.id
  const organisation = organisationsQuery.data?.results.find(
    (v) => v.id === organisationId,
  )
  const projectsQuery = useGetProjectsQuery(
    organisationId ? { organisationId } : skipToken,
  )
  const { permission: canCreateProject } = useHasPermission({
    id: organisationId,
    level: 'organisation',
    permission: organisation
      ? Utils.getCreateProjectPermission(organisation)
      : OrganisationPermission.CREATE_PROJECT,
  })

  const openProject = (project: Pick<Project, 'id'>) => {
    // Loads the environments first, as the project page expects them
    getEnvironments(getStore(), { projectId: project.id }).then(() => {
      history.push(`/project/${project.id}`)
      onNavigate()
    })
  }

  return {
    canCreateOrganisation: Utils.canCreateOrganisation(),
    canCreateProject,
    openProject,
    organisation,
    organisationsQuery,
    pickOrganisation: setPickedId,
    projectsQuery,
  }
}

export default useSwitcherData
