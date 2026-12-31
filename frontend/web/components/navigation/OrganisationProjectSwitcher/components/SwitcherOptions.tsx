import { FC, useId } from 'react'
import BareButton from 'components/base/forms/BareButton'
import List, { ListItem, listItemClassName } from 'components/base/List'

export type SwitcherListItem = { id: number; name: string }

type SwitcherOptionsProps = {
  label: string
  items: SwitcherListItem[]
  selectedId: number | undefined
  onSelect: (item: SwitcherListItem) => void
  asSheet: boolean
}

const SwitcherOptions: FC<SwitcherOptionsProps> = ({
  asSheet,
  items,
  label,
  onSelect,
  selectedId,
}) => {
  const id = useId()
  return (
    <List asSheet={asSheet} role='listbox' aria-label={label}>
      {items.map((item) => {
        const selected = item.id === selectedId
        return (
          <BareButton
            key={item.id}
            className={listItemClassName()}
            role='option'
            aria-selected={selected}
            title={item.name}
            onClick={() => onSelect(item)}
          >
            <ListItem id={`${id}-${item.id}`} selected={selected}>
              <span className='text-truncate'>{item.name}</span>
            </ListItem>
          </BareButton>
        )
      })}
    </List>
  )
}

export default SwitcherOptions
