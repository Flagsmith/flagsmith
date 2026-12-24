import { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetOrganisationsQuery } from 'common/services/useOrganisation'
import { useGetProjectsQuery } from 'common/services/useProject'
import { getEnvironments } from 'common/services/useEnvironment'
import { getStore } from 'common/store'
import AppActions from 'common/dispatcher/app-actions'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import { useGetPermissionQuery } from 'common/services/usePermission'
import Utils from 'common/utils/utils'
import { Project } from 'common/types/responses'
import CreateOrganisationModal from 'components/modals/CreateOrganisation'
import { listedOrganisationId } from 'components/navigation/OrganisationProjectSwitcher/utils/listedOrganisation'
import { canCreateProjectIn } from 'components/navigation/OrganisationProjectSwitcher/utils/createProjectPermission'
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
  const { data: permissions } = useGetPermissionQuery(
    organisationId ? { id: organisationId, level: 'organisation' } : skipToken,
  )
  // Not until the organisation is known, as it may restrict creating
  const canCreateProject =
    !!organisation &&
    canCreateProjectIn(
      organisation.role,
      permissions,
      Utils.getCreateProjectPermission(organisation),
    )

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
      // The project page selects it too; doing it here makes the switch explicit
      if (organisationId && organisationId !== current?.id) {
        AppActions.selectOrganisation(organisationId)
        AppActions.getOrganisation(organisationId)
      }
      close()
    })
  }
  const openOrganisation = () => {
    if (!organisationId) return
    AppActions.selectOrganisation(organisationId)
    AppActions.getOrganisation(organisationId)
    history.push(Utils.getOrganisationHomePage(`${organisationId}`))
    close()
  }
  const createOrganisation = () => {
    close()
    openModal('Create Organisation', <CreateOrganisationModal />, 'side-modal')
  }
  const createProject = () => {
    if (!organisationId) return
    AppActions.selectOrganisation(organisationId)
    AppActions.getOrganisation(organisationId)
    // ProjectManageWidget opens the create modal from this state
    history.push(`/organisation/${organisationId}/projects`, { create: true })
    close()
  }

  return {
    createOrganisation: Utils.canCreateOrganisation()
      ? createOrganisation
      : undefined,
    createProject: canCreateProject ? createProject : undefined,
    openOrganisation,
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
