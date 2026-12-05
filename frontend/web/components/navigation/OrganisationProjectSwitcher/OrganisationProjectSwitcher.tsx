import { FC } from 'react'
import { NavLink } from 'react-router-dom'
import classNames from 'classnames'
import Popover from 'components/base/Popover'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import SwitcherContainer from './components/SwitcherContainer'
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
      className='organisation-project-switcher__link d-flex ps-2 py-1 rounded-md text-default'
    >
      <BodyText inline weight='semibold' className='text-truncate'>
        {label}
      </BodyText>
    </NavLink>
    <Popover
      aria-label='Switch organisation or project'
      renderTrigger={(props) => (
        <BareButton
          {...props}
          aria-label={`Switch from ${label}`}
          className='organisation-project-switcher__toggle d-flex flex-column px-1 py-1 rounded-md icon-secondary'
        >
          <Icon name='chevron-up' width={10} />
          <Icon name='chevron-down' width={10} />
        </BareButton>
      )}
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
