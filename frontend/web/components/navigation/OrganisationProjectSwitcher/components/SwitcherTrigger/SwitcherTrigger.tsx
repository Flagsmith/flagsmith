import { FC } from 'react'
import classNames from 'classnames'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import { PopoverTriggerProps } from 'components/base/Popover'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'

import './SwitcherTrigger.scss'

type SwitcherTriggerProps = PopoverTriggerProps & { label: string }

// On phones the whole name opens the switcher, as the arrows alone are too
// small to tap. The current project in the sheet still links to its home.
const SwitcherTrigger: FC<SwitcherTriggerProps> = ({ label, ...props }) => {
  const isPhone = useBreakpoint('isPhone')

  return (
    <BareButton
      {...props}
      aria-label={`Switch from ${label}`}
      className={classNames(
        'switcher-trigger d-flex align-items-center rounded-md',
        isPhone
          ? 'switcher-trigger--name gap-1 ps-2 pe-1 text-default'
          : 'px-1 py-1',
      )}
    >
      {isPhone && (
        <BodyText inline weight='semibold' className='text-truncate'>
          {label}
        </BodyText>
      )}
      <span className='d-flex flex-column icon-secondary'>
        <Icon name='chevron-up' width={10} />
        <Icon name='chevron-down' width={10} />
      </span>
    </BareButton>
  )
}

export default SwitcherTrigger
