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
import CreateOrganisationModal from 'components/modals/CreateOrganisation'
import { listedOrganisationId } from 'components/navigation/OrganisationProjectSwitcher/utils/listedOrganisation'
import { isProjectListLoading } from 'components/navigation/OrganisationProjectSwitcher/utils/projectListLoading'

// Lists the projects of the current organisation, or of the one picked in the
// switcher. The create actions are undefined without permission.
const useSwitcher = (close: () => void) => {
  const history = useHistory()
  const current = useSelectedOrganisation()
  const [pickedId, setPickedId] = useState<number>()
  const organisations = useGetOrganisationsQuery({})
  const organisationId = listedOrganisationId(pickedId, current?.id)
  const organisation = organisations.data?.results.find(
    (v) => v.id === organisationId,
  )
  const projects = useGetProjectsQuery(
    organisationId ? { organisationId } : skipToken,
  )
  const { permission: canCreateProject } = useHasPermission({
    id: organisationId,
    level: 'organisation',
    permission: organisation
      ? Utils.getCreateProjectPermission(organisation)
      : OrganisationPermission.CREATE_PROJECT,
  })

  const [openingId, setOpeningId] = useState<number>()
  const openProject = (project: Pick<Project, 'id'>) => {
    // A second click while one loads would navigate twice
    if (openingId) return
    setOpeningId(project.id)
    // Loads the environments first, as the project page expects them
    getEnvironments(
      getStore(),
      { projectId: project.id },
      { subscribe: false },
    ).then((result) => {
      setOpeningId(undefined)
      if (result.error) {
        toast('Could not open the project. Please try again.', 'danger')
        return
      }
      history.push(`/project/${project.id}`)
      close()
    })
  }
  const createOrganisation = () => {
    close()
    openModal('Create Organisation', <CreateOrganisationModal />, 'side-modal')
  }
  const createProject = () => {
    document.location = `/organisation/${organisationId}/projects/?create=1`
  }

  return {
    createOrganisation: Utils.canCreateOrganisation()
      ? createOrganisation
      : undefined,
    createProject: canCreateProject ? createProject : undefined,
    openProject,
    organisation,
    organisations: {
      isError: organisations.isError,
      isLoading: organisations.isLoading,
      items: organisations.data?.results,
      onRetry: organisations.refetch,
    },
    pickOrganisation: setPickedId,
    projects: {
      isError: projects.isError,
      isLoading: isProjectListLoading({
        hasCurrentData: !!projects.currentData,
        isFetching: projects.isFetching,
        organisationId,
      }),
      // data still holds the previous organisation's projects while these load
      items: projects.currentData,
      onRetry: projects.refetch,
    },
  }
}

export default useSwitcher
