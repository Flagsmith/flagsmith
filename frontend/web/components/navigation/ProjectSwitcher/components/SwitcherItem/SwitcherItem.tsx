import { FC } from 'react'
import classNames from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import { colorIconAction } from 'common/theme/tokens'

import './SwitcherItem.scss'

export type SwitcherVariant = 'popover' | 'sheet'

type SwitcherItemProps = {
  name: string
  selected: boolean
  onSelect: () => void
  variant: SwitcherVariant
}

const SwitcherItem: FC<SwitcherItemProps> = ({
  name,
  onSelect,
  selected,
  variant,
}) => (
  <BareButton
    data-switcher-item
    className={classNames(
      'switcher-item d-flex align-items-center gap-2 w-100 px-3 py-2 rounded-md text-start',
      {
        'bg-surface-action-subtle': selected,
        'switcher-item--sheet': variant === 'sheet',
      },
    )}
    aria-current={selected || undefined}
    title={name}
    onClick={onSelect}
  >
    <BodyText
      inline
      weight={selected ? 'semibold' : undefined}
      className='flex-grow-1 text-truncate'
    >
      {name}
    </BodyText>
    {selected && (
      <span className='d-flex flex-shrink-0'>
        <Icon name='checkmark-circle' width={16} fill={colorIconAction} />
      </span>
    )}
  </BareButton>
)

export default SwitcherItem
