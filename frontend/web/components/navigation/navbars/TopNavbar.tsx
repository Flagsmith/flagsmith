import React, { FC } from 'react'
import SelectOrgAndProject from 'components/navigation/SelectOrgAndProject'
import GithubStar from 'components/GithubStar'
import Utils from 'common/utils/utils'
import { NavLink } from 'react-router-dom'
import Icon from 'components/icons/Icon'
import Headway from 'components/Headway'
import { Project } from 'common/types/responses'
import AccountDropdown from 'components/navigation/AccountDropdown'
import ThemeToggle from 'components/ThemeToggle'
import Row from 'components/base/grid/Row'
import { colorIconSecondary, colorIconWarning } from 'common/theme/tokens'
import ColorSwatch from 'components/ColorSwatch'
import { useSetupPending } from 'components/navigation/useSetupPending'

type TopNavType = {
  activeProject: Project | undefined
  projectId?: number
  // The environment in the URL, if any.
  environmentKey?: string
}

const TopNavbar: FC<TopNavType> = ({
  activeProject,
  environmentKey,
  projectId,
}) => {
  const setupPending = useSetupPending(environmentKey)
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
            <span className='position-relative'>
              <Icon name='rocket' width={20} fill={colorIconSecondary} />
              {setupPending && (
                <ColorSwatch
                  color={colorIconWarning}
                  shape='circle'
                  size='sm'
                  className='position-absolute top-0 start-100 translate-middle'
                />
              )}
            </span>
            <span className='d-none d-md-block'>Getting Started</span>
            {setupPending && (
              <span className='visually-hidden'>, setup not finished</span>
            )}
          </NavLink>
          <a
            className='d-flex gap-1 ps-3 text-end lh-1 align-items-center'
            href={'https://docs.flagsmith.com'}
          >
            <span>
              <Icon name='file-text' width={20} fill={colorIconSecondary} />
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
                <Icon name='person' width={20} fill={colorIconSecondary} />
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
