import { skipToken } from '@reduxjs/toolkit/query'
import Project from 'common/project'
import { useCurrentOrganisation } from './useCurrentOrganisation'
import { projectService, useGetProjectsQuery } from 'common/services/useProject'
import { getStore } from 'common/store'
import { ProjectSummary } from 'common/types/responses'
import { getCurrentOrganisation } from './useCurrentOrganisation'
import { useGetUsersQuery } from 'common/services/useUser'
import { useGetUserInvitesQuery } from 'common/services/useInvites'
import { useGetInviteLinksQuery } from 'common/services/useInviteLink'
import { useGetSubscriptionMetadataQuery } from 'common/services/useSubscriptionMetadata'

// Org-scoped reads for the current organisation. Each skips until one is
// selected, so callers see `undefined` rather than another org's data.
const useOrganisationId = (): number | undefined => useCurrentOrganisation()?.id

export const useOrganisationProjects = () => {
  const organisationId = useOrganisationId()
  return useGetProjectsQuery(organisationId ? { organisationId } : skipToken)
}

export const useOrganisationUsers = () => {
  const organisationId = useOrganisationId()
  return useGetUsersQuery(organisationId ? { organisationId } : skipToken)
}

export const useOrganisationInvites = () => {
  const organisationId = useOrganisationId()
  return useGetUserInvitesQuery(organisationId ? { organisationId } : skipToken)
}

export const useOrganisationInviteLinks = () => {
  const organisationId = useOrganisationId()
  return useGetInviteLinksQuery(
    organisationId && !Project.hideInviteLinks ? { organisationId } : skipToken,
  )
}

export const useOrganisationSubscriptionMeta = () => {
  const organisationId = useOrganisationId()
  return useGetSubscriptionMetadataQuery(
    organisationId ? { id: organisationId } : skipToken,
  )
}

// For non-React code: the current organisation's cached project list.
export const getOrganisationProjects = (): ProjectSummary[] | undefined => {
  const organisationId = getCurrentOrganisation()?.id
  if (!organisationId) return undefined
  return projectService.endpoints.getProjects.select({ organisationId })(
    getStore().getState(),
  ).data
}
