import { FC } from 'react'
import classNames from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'

type SwitcherItemProps = {
  name: string
  selected: boolean
  onSelect: () => void
}

const SwitcherItem: FC<SwitcherItemProps> = ({ name, onSelect, selected }) => (
  <BareButton
    data-switcher-item
    className={classNames(
      'org-project-switcher__item d-flex align-items-center gap-2 w-100 px-3 py-2 rounded-md text-start',
      { 'bg-surface-action-subtle': selected },
    )}
    aria-current={selected || undefined}
    title={name}
    onClick={onSelect}
  >
    <BodyText
      inline
      weight={selected ? 'semibold' : undefined}
      className='flex-1 text-truncate'
    >
      {name}
    </BodyText>
    {selected && (
      <Icon
        name='checkmark-circle'
        width={16}
        className='flex-shrink-0 icon-action'
      />
    )}
  </BareButton>
)

export default SwitcherItem
