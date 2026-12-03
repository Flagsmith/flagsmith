import React, { FC } from 'react'
import NavSubLink from 'components/navigation/NavSubLink'
import { gitBranch } from 'ionicons/icons'
import SegmentsIcon from 'components/icons/SegmentsIcon'
import Permission, { useHasPermission } from 'common/providers/Permission'
import AuditLogIcon from 'components/icons/AuditLogIcon'
import Icon from 'components/icons/Icon'
import Utils from 'common/utils/utils'
import OverflowNav from 'components/navigation/OverflowNav'
import ProjectChangeRequestsLink from 'components/ProjectChangeRequestsLink'
import { ProjectPermission } from 'common/types/permissions.types'

type ProjectNavType = {
  environmentId?: string
  projectId?: number
}

const ProjectNavbar: FC<ProjectNavType> = ({ environmentId, projectId }) => {
  const integrations = Object.keys(Utils.getIntegrationData() ?? {})
  const { permission: projectAdmin } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.ADMIN,
  })
  const projectMetricsTooltipEnabled = Utils.getFlagsmithHasFeature(
    'project_metrics_tooltip',
  )
  return (
    <OverflowNav
      label='More project pages'
      gap={3}
      key='project'
      containerClassName='px-2 pb-1 pb-md-0 pb-mb-0 bg-faint'
      className='py-0 d-flex'
    >
      <NavSubLink
        icon={gitBranch}
        id={`features-link`}
        isActive={(_, location) =>
          location.pathname.startsWith(
            `/project/${projectId}/environment/${environmentId}`,
          )
        }
        to={`/project/${projectId}/environment/${environmentId}/features`}
      >
        Environments
      </NavSubLink>
      <NavSubLink
        icon={<SegmentsIcon fill='currentColor' />}
        id={`segments-link`}
        to={`/project/${projectId}/segments`}
      >
        Segments
      </NavSubLink>
      <NavSubLink
        icon={<Icon name='refresh' />}
        id='lifecycle-link'
        to={`/project/${projectId}/lifecycle`}
        isActive={(_, location) =>
          location.pathname.startsWith(`/project/${projectId}/lifecycle`)
        }
      >
        Lifecycle
      </NavSubLink>
      <Permission
        level='project'
        permission={ProjectPermission.VIEW_AUDIT_LOG}
        id={projectId ?? ''}
      >
        {({ permission }) =>
          permission && (
            <NavSubLink
              icon={<AuditLogIcon fill='currentColor' />}
              id='audit-log-link'
              to={`/project/${projectId}/audit-log`}
              data-test='audit-log-link'
            >
              Audit Log
            </NavSubLink>
          )
        }
      </Permission>
      {Utils.getFlagsmithHasFeature('segment_change_requests') && (
        <ProjectChangeRequestsLink projectId={String(projectId)} />
      )}
      {!!integrations.length && (
        <NavSubLink
          icon={<Icon name='layers' />}
          id='integrations-link'
          to={`/project/${projectId}/integrations`}
        >
          Integrations
        </NavSubLink>
      )}
      {projectMetricsTooltipEnabled && (
        <NavSubLink
          icon={<Icon name='bar-chart' />}
          to={`/project/${projectId}/reporting`}
          id='reporting-link'
          disabled
          tooltip={
            Utils.getFlagsmithValue('project_metrics_tooltip') ||
            'Coming soon - fallback'
          }
        >
          Reporting
        </NavSubLink>
      )}
      <NavSubLink
        icon={<Icon name='difference' />}
        id='compare-link'
        to={`/project/${projectId}/compare`}
      >
        Compare
      </NavSubLink>
      {projectAdmin && Utils.getFlagsmithHasFeature('release_pipelines') && (
        <NavSubLink
          icon={<Icon name='flash' />}
          id='release-pipelines-link'
          to={`/project/${projectId}/release-pipelines`}
        >
          Pipelines
        </NavSubLink>
      )}
      {projectAdmin && (
        <NavSubLink
          icon={<Icon name='setting' width={24} />}
          id='project-settings-link'
          to={`/project/${projectId}/settings`}
        >
          Project Settings
        </NavSubLink>
      )}
    </OverflowNav>
  )
}

export default ProjectNavbar
