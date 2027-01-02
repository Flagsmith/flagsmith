import { ChangeEvent } from 'react'
import Utils from 'common/utils/utils'
import './ExperimentsListControls.scss'
import Input from 'components/base/forms/Input'

// Status tabs and a search field above a list. Shared by Experiments and
// Gradual Rollouts so both lists filter the same way.
type ExperimentsListControlsProps<T extends string> = {
  tabs: { value: T; label: string }[]
  activeTab: T
  onTabChange: (tab: T) => void
  searchInput: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
}

function ExperimentsListControls<T extends string>({
  activeTab,
  onSearchChange,
  onTabChange,
  searchInput,
  searchPlaceholder = 'Search experiments...',
  tabs,
}: ExperimentsListControlsProps<T>) {
  return (
    <div className='experiments-controls'>
      <div className='experiments-controls__tabs'>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type='button'
            className={`experiments-controls__tab ${
              activeTab === tab.value ? 'experiments-controls__tab--active' : ''
            }`}
            onClick={() => onTabChange(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className='experiments-controls__search'>
        <Input
          value={searchInput}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            onSearchChange(Utils.safeParseEventValue(e))
          }
          placeholder={searchPlaceholder}
          search
          size='small'
        />
      </div>
    </div>
  )
}

export default ExperimentsListControls
