import { KeyboardEvent } from 'react'
import Input from 'components/base/forms/Input'
import './SelectSearch.scss'

type SelectSearchProps = {
  value: string
  onChange: (value: string) => void
  // ArrowDown moves into the options, Enter picks the first match
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void
  'aria-label': string
}

const SelectSearch = ({
  'aria-label': ariaLabel,
  onChange,
  onKeyDown,
  value,
}: SelectSearchProps) => (
  <div className='ds-select-search position-sticky top-0 p-1 bg-surface-default'>
    <Input
      search
      size='small'
      className='w-100'
      // Not type='search': the browser adds its own clear button
      role='searchbox'
      autoComplete='off'
      placeholder='Search'
      aria-label={`Search ${ariaLabel}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
    />
  </div>
)

export default SelectSearch
