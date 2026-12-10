import { FC } from 'react'
import { NavLink } from 'react-router-dom'
import classNames from 'classnames'
import Popover from 'components/base/Popover'
import { BodyText } from 'components/base/typography'
import SwitcherContainer from './components/SwitcherContainer'
import SwitcherTrigger from './components/SwitcherTrigger'
import './OrganisationProjectSwitcher.scss'

type OrganisationProjectSwitcherProps = {
  // The organisation or project name, linking to its home page
  label: string
  to: string
  // Also the link's data-test, which the E2E tests use
  linkId: string
  projectId?: number
  current?: boolean
}

const OrganisationProjectSwitcher: FC<OrganisationProjectSwitcherProps> = ({
  current,
  label,
  linkId,
  projectId,
  to,
}) => (
  <span
    className={classNames('d-inline-flex align-items-center rounded-md', {
      'bg-surface-muted': current,
    })}
  >
    <NavLink
      id={linkId}
      data-test={linkId}
      to={to}
      className='organisation-project-switcher__link d-none d-md-flex ps-2 py-1 rounded-md text-default'
    >
      <BodyText inline weight='semibold' className='text-truncate'>
        {label}
      </BodyText>
    </NavLink>
    <Popover
      aria-label='Switch organisation or project'
      renderTrigger={(props) => <SwitcherTrigger {...props} label={label} />}
    >
      {(close, asSheet) => (
        <SwitcherContainer
          asSheet={asSheet}
          close={close}
          projectId={projectId}
        />
      )}
    </Popover>
  </span>
)

export default OrganisationProjectSwitcher
