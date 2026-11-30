import React, { FC } from 'react'
import { Link } from 'react-router-dom'
import Utils from 'common/utils/utils'
import { Project } from 'common/types/responses'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import { BodyText } from 'components/base/typography'
import OrganisationProjectSwitcher from './OrganisationProjectSwitcher'
import LegacyOrgAndProjectLinks from './LegacyOrgAndProjectLinks'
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
  const newSwitcher = Utils.getFlagsmithHasFeature('new_project_switcher')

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
      {!isAppLevelPage && !newSwitcher && (
        <LegacyOrgAndProjectLinks
          organisation={organisation}
          activeProject={activeProject}
          projectId={projectId}
        />
      )}
      {!isAppLevelPage && newSwitcher && (
        <div className='d-flex gap-1 ml-1 align-items-center'>
          <div
            className={
              hasProject ? 'd-none d-md-flex align-items-center gap-1' : ''
            }
          >
            <OrganisationProjectSwitcher
              label={organisation?.name ?? ''}
              to={
                organisation
                  ? Utils.getOrganisationHomePage(`${organisation.id}`)
                  : '/organisations'
              }
              linkId='organisation-link'
              projectId={projectId}
              current={!hasProject}
            />
            {hasProject && (
              <BodyText inline muted>
                /
              </BodyText>
            )}
          </div>
          {hasProject && (
            <OrganisationProjectSwitcher
              label={activeProject.name}
              to={`/project/${activeProject.id}`}
              linkId='project-link'
              projectId={projectId}
              current
            />
          )}
        </div>
      )}
    </Row>
  )
}

export default SelectOrgAndProject
