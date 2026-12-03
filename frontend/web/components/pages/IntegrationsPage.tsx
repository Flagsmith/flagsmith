import Loader from 'components/Loader'
import { skipToken } from '@reduxjs/toolkit/query'
import React, { FC, useEffect } from 'react'
import IntegrationList from 'components/IntegrationList'
import { useHasPermission } from 'common/providers/Permission'
import Constants from 'common/constants'
import PageTitle from 'components/PageTitle'
import Utils from 'common/utils/utils'
import API from 'project/api'
import { useGetProjectQuery } from 'common/services/useProject'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  OrganisationPermission,
  ProjectPermission,
} from 'common/types/permissions.types'

export const integrationCategories = [
  'AI',
  'Analytics',
  'Authentication',
  'CI/CD',
  'Developer tools',
  'Enterprise tools',
  'Infrastructure',
  'Messaging',
  'Monitoring',
  'Project Management',
  'Webhooks',
] as const
export type IntegrationSummary = {
  categories: (typeof integrationCategories)[number][]
  image: string
  title: string
}

const IntegrationsPage: FC = () => {
  const { organisationId, projectId } = useRouteContext()
  useEffect(() => {
    API.trackPage(Constants.pages.INTEGRATIONS)
  }, [])

  const integrationData = Utils.getIntegrationData()
  const integrations = Object.keys(integrationData).sort((a, b) =>
    (integrationData[a]?.title || a).localeCompare(
      integrationData[b]?.title || b,
    ),
  )
  const { isLoading: permissionsLoading, permission } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.ADMIN,
  })
  const { permission: isOrgAdmin } = useHasPermission({
    id: organisationId,
    level: 'organisation',
    permission: OrganisationPermission.ADMIN,
  })
  const { data: project } = useGetProjectQuery(
    projectId ? { id: projectId } : skipToken,
  )
  return (
    <div className='app-container container'>
      <PageTitle title={'Project Integrations'}>
        Enhance Flagsmith with your favourite tools. Have any products you want
        to see us integrate with? Message us and we will be right with you.
      </PageTitle>
      {permissionsLoading ? (
        <Loader />
      ) : (
        <div>
          <div>
            {permission ? (
              <div>
                {project && (
                  <IntegrationList
                    projectId={projectId?.toString() || ''}
                    integrations={integrations}
                    isOrgAdmin={isOrgAdmin}
                  />
                )}
              </div>
            ) : (
              <div
                dangerouslySetInnerHTML={{
                  __html: Constants.projectPermissions(ProjectPermission.ADMIN),
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default IntegrationsPage
