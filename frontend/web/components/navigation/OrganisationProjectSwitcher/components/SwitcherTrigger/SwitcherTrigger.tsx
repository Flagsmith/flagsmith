import { FC } from 'react'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import { PopoverTriggerProps } from 'components/base/Popover'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'

import './SwitcherTrigger.scss'

type SwitcherTriggerProps = PopoverTriggerProps & { label: string }

const SwitchIcon: FC = () => (
  <span className='d-flex flex-column icon-secondary'>
    <Icon name='chevron-up' width={10} />
    <Icon name='chevron-down' width={10} />
  </span>
)

// On phones the whole name opens the switcher, as the arrows alone are too
// small to tap. The current row in the sheet still links to its home.
const SwitcherTrigger: FC<SwitcherTriggerProps> = ({ label, ...props }) => {
  const isPhone = useBreakpoint('isPhone')

  if (isPhone) {
    return (
      <BareButton
        {...props}
        aria-label={`Switch from ${label}`}
        className='switcher-trigger switcher-trigger--name d-flex align-items-center gap-1 ps-2 pe-1 rounded-md text-default'
      >
        <BodyText inline weight='semibold' className='text-truncate'>
          {label}
        </BodyText>
        <SwitchIcon />
      </BareButton>
    )
  }

  return (
    <BareButton
      {...props}
      aria-label={`Switch from ${label}`}
      className='switcher-trigger d-flex px-1 py-1 rounded-md'
    >
      <SwitchIcon />
    </BareButton>
  )
}

export default SwitcherTrigger
