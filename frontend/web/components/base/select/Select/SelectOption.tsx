import BareButton from 'components/base/forms/BareButton'
import { ListItem, listItemClassName } from 'components/base/List'
import { optionClick } from './optionClick'
import { SelectOption as Option, SelectValue } from './types'

type SelectOptionProps<V extends SelectValue> = {
  option: Option<V>
  // Prefix for the label and description ids
  id: string
  isSelected: boolean
  onChange: (value: V) => void
  close: () => void
}

const SelectOption = <V extends SelectValue>({
  close,
  id,
  isSelected,
  onChange,
  option,
}: SelectOptionProps<V>) => (
  <BareButton
    className={listItemClassName()}
    role='option'
    aria-selected={isSelected}
    aria-disabled={option.disabled || undefined}
    aria-labelledby={`${id}-label`}
    aria-describedby={option.description ? `${id}-description` : undefined}
    onClick={() => {
      const action = optionClick(!!option.disabled, isSelected)
      if (action === 'ignore') return
      if (action === 'change') onChange(option.value)
      close()
    }}
  >
    <ListItem id={id} description={option.description} selected={isSelected}>
      {option.label}
    </ListItem>
  </BareButton>
)

export default SelectOption
