import React, { FC } from 'react'
import { Link } from 'react-router-dom'
import { Project } from 'common/types/responses'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import OrgProjectSwitcher from './OrgProjectSwitcher'
import { appLevelPaths } from './constants'

type SelectOrgAndProjectType = {
  activeProject: Project | undefined
  projectId?: number
}

const SelectOrgAndProject: FC<SelectOrgAndProjectType> = ({
  activeProject,
  projectId,
}) => {
  const isAppLevelPage = appLevelPaths.includes(document.location.pathname)
  const organisation = useSelectedOrganisation()
  const hasProject = !!activeProject && !!projectId

  return (
    <Row className='gap-2'>
      <Link data-test='home-link' to={'/organisations'}>
        <img
          style={{
            height: 24,
            width: 24,
          }}
          src='/static/images/nav-logo.png'
        />
      </Link>
      {!isAppLevelPage && (
        <div className='d-flex gap-1 ml-1 align-items-center'>
          <div
            className={
              hasProject ? 'd-none d-md-flex align-items-center gap-1' : ''
            }
          >
            <OrgProjectSwitcher
              label={organisation?.name ?? ''}
              projectId={projectId}
              active={!hasProject}
            />
            {hasProject && <span className='text-secondary'>/</span>}
          </div>
          {hasProject && (
            <OrgProjectSwitcher
              label={activeProject.name}
              projectId={projectId}
              active
            />
          )}
        </div>
      )}
    </Row>
  )
}

export default SelectOrgAndProject
