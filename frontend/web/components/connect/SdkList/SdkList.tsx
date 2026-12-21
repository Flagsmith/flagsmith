import React, { FC } from 'react'
import { NavGroup, NavItem } from 'components/base/Nav'
import { useRovingSelection } from 'common/hooks/useRovingSelection'
import {
  SDK_LANGS,
  SdkLang,
  getKeyTypeLabel,
  splitSdkLangs,
} from 'components/connect/sdkLangs'
import './SdkList.scss'

export type SdkListProps = {
  selected: SdkLang
  onSelect: (lang: SdkLang) => void
}

const { popular, rest } = splitSdkLangs(SDK_LANGS)
const SDK_LABELS = SDK_LANGS.map((lang) => lang.label)

// The wide screen SDK picker: a listbox of every SDK, the popular ones as
// larger rows with their key type, the rest compact. Up, Down, Home and End
// rove across the options and selection follows focus, as in SdkPicker.
const SdkList: FC<SdkListProps> = ({ onSelect, selected }) => {
  const { getItemProps } = useRovingSelection({
    ids: SDK_LABELS,
    onSelect: (label) => {
      const lang = SDK_LANGS.find((l) => l.label === label)
      if (lang) onSelect(lang)
    },
    orientation: 'vertical',
    selectedId: selected.label,
  })

  const renderOption = (lang: SdkLang, compact: boolean) => {
    const Logo = lang.logo
    const isSelected = lang.label === selected.label
    return (
      <NavItem
        key={lang.label}
        {...getItemProps(lang.label)}
        role='option'
        aria-selected={isSelected}
        active={isSelected}
        size={compact ? 'compact' : 'default'}
        leading={<Logo />}
        description={compact ? undefined : getKeyTypeLabel(lang.keyType)}
        onClick={() => onSelect(lang)}
      >
        {lang.label}
      </NavItem>
    )
  }

  return (
    <div role='listbox' aria-label='SDK' className='sdk-list'>
      <NavGroup role='group' label='Popular'>
        {popular.map((lang) => renderOption(lang, false))}
      </NavGroup>
      <NavGroup role='group' label='All SDKs'>
        {rest.map((lang) => renderOption(lang, true))}
      </NavGroup>
    </div>
  )
}

export default SdkList
