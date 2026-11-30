import { FC } from 'react'
import classNames from 'classnames'
import Popover from 'components/base/Popover'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import SwitcherPanel from './SwitcherPanel'
import './OrgProjectSwitcher.scss'

type OrgProjectSwitcherProps = {
  // The organisation or project name the trigger shows
  label: string
  projectId?: number
  active?: boolean
}

const OrgProjectSwitcher: FC<OrgProjectSwitcherProps> = ({
  active,
  label,
  projectId,
}) => (
  <Popover
    aria-label='Switch project'
    renderTrigger={(props, isOpen) => (
      <BareButton
        {...props}
        className={classNames(
          'org-project-switcher__trigger d-inline-flex align-items-center gap-1 ps-2 pe-1 py-1 rounded-md text-default',
          { 'bg-surface-muted': active || isOpen },
        )}
      >
        <BodyText inline weight='semibold' className='text-truncate'>
          {label}
        </BodyText>
        <span
          className='d-flex flex-column flex-shrink-0 icon-secondary'
          aria-hidden
        >
          <Icon name='chevron-up' width={10} />
          <Icon name='chevron-down' width={10} />
        </span>
      </BareButton>
    )}
  >
    {(close, asSheet) => (
      <SwitcherPanel asSheet={asSheet} close={close} projectId={projectId} />
    )}
  </Popover>
)

export default OrgProjectSwitcher
