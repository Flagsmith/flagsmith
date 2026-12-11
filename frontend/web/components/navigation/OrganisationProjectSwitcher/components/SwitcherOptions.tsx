import { FC, useId } from 'react'
import BareButton from 'components/base/forms/BareButton'
import List, {
  ListItem,
  listItemClassName,
  useListRow,
} from 'components/base/List'

export type SwitcherListItem = { id: number; name: string }

type SwitcherOptionProps = {
  id: string
  item: SwitcherListItem
  selected: boolean
  onSelect: (item: SwitcherListItem) => void
}

const SwitcherOption: FC<SwitcherOptionProps> = ({
  id,
  item,
  onSelect,
  selected,
}) => (
  <BareButton
    ref={useListRow()}
    className={listItemClassName()}
    role='option'
    aria-selected={selected}
    title={item.name}
    onClick={() => onSelect(item)}
  >
    <ListItem id={id} selected={selected}>
      <span className='text-truncate'>{item.name}</span>
    </ListItem>
  </BareButton>
)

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
      {items.map((item) => (
        <SwitcherOption
          key={item.id}
          id={`${id}-${item.id}`}
          item={item}
          selected={item.id === selectedId}
          onSelect={onSelect}
        />
      ))}
    </List>
  )
}

export default SwitcherOptions
