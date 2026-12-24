import React, { FC } from 'react'
import { NavLink } from 'react-router-dom'
import classNames from 'classnames'
import BreadcrumbSeparator from 'components/BreadcrumbSeparator'
import Utils from 'common/utils/utils'
import { Organisation, Project } from 'common/types/responses'

type LegacyOrgAndProjectLinksProps = {
  organisation: Organisation | undefined
  activeProject: Project | undefined
  projectId?: number
}

// The breadcrumb before new_project_switcher; goes with BreadcrumbSeparator
// once the flag is removed
const LegacyOrgAndProjectLinks: FC<LegacyOrgAndProjectLinksProps> = ({
  activeProject,
  organisation,
  projectId,
}) => (
  <div className='d-flex gap-1 ml-1 align-items-center'>
    <div className={!!activeProject && !!projectId ? 'd-none d-md-block' : ''}>
      <BreadcrumbSeparator
        projectId={projectId}
        hideSlash={!activeProject}
        focus='organisation'
      >
        <NavLink
          id='organisation-link'
          data-test='organisation-link'
          activeClassName='active'
          className={classNames('breadcrumb-link', {
            active: !projectId,
          })}
          to={Utils.getOrganisationHomePage()}
        >
          <div>{organisation?.name}</div>
        </NavLink>
      </BreadcrumbSeparator>
    </div>
    {!!activeProject && !!projectId && (
      <BreadcrumbSeparator projectId={projectId} hideSlash focus='project'>
        <NavLink
          to={`/project/${activeProject.id}`}
          id='project-link'
          activeClassName='active'
          className={'breadcrumb-link active'}
        >
          <div>{activeProject.name}</div>
        </NavLink>
      </BreadcrumbSeparator>
    )}
  </div>
)

export default LegacyOrgAndProjectLinks
