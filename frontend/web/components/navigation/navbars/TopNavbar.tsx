import React, { FC } from 'react'
import SelectOrgAndProject from 'components/navigation/SelectOrgAndProject'
import GithubStar from 'components/GithubStar'
import Utils from 'common/utils/utils'
import { NavLink } from 'react-router-dom'
import Headway from 'components/Headway'
import { Project } from 'common/types/responses'
import AccountDropdown from 'components/navigation/AccountDropdown'
import ThemeToggle from 'components/ThemeToggle'
import SetupPendingDot from 'components/navigation/SetupPendingDot'
import { FileTextIcon, PersonIcon, RocketIcon } from 'components/icons'

type TopNavType = {
  activeProject: Project | undefined
  projectId?: number
  environmentId?: string
}

const TopNavbar: FC<TopNavType> = ({
  activeProject,
  environmentId,
  projectId,
}) => {
  return (
    <React.Fragment>
      <nav className='mt-2 mb-1 space flex-row hidden-xs-down'>
        <SelectOrgAndProject
          activeProject={activeProject}
          projectId={projectId}
        />
        <Row className='align-items-center'>
          <div className='me-3'>
            <GithubStar />
          </div>
          {Utils.getFlagsmithHasFeature('dark_mode_nav_toggle') && (
            <div className='me-3'>
              <ThemeToggle />
            </div>
          )}
          <NavLink
            activeClassName='active'
            to={'/getting-started'}
            className='d-flex gap-1 d-none d-md-flex text-end lh-1 align-items-center'
          >
            <span className='position-relative d-inline-flex'>
              <RocketIcon width={20} fill='#9DA4AE' />
              <SetupPendingDot environmentKey={environmentId} />
            </span>
            <span className='d-none d-md-block'>Getting Started</span>
          </NavLink>
          <a
            className='d-flex gap-1 ps-3 text-end lh-1 align-items-center'
            href={'https://docs.flagsmith.com'}
          >
            <span>
              <FileTextIcon width={20} fill='#9DA4AE' />
            </span>
            <span className='d-none d-md-block'>Docs</span>
          </a>
          <Headway className='cursor-pointer ps-3' />

          {Utils.getFlagsmithHasFeature('persona_based_views') ? (
            <AccountDropdown />
          ) : (
            <NavLink
              className='d-flex ps-3 lh-1 align-items-center'
              id='account-settings-link'
              data-test='account-settings-link'
              activeClassName='active'
              to={'/account'}
            >
              <span className='mr-1'>
                <PersonIcon width={20} fill='#9DA4AE' />
              </span>
              <span className='d-none d-md-block'>Account</span>
            </NavLink>
          )}
        </Row>
      </nav>
    </React.Fragment>
  )
}

export default TopNavbar
