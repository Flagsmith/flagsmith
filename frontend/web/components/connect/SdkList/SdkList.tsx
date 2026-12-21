import React, { FC, KeyboardEvent, useRef } from 'react'
import { NavGroup, NavItem } from 'components/base/Nav'
import { getRovingIndex } from 'components/connect/rovingIndex'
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

// The wide screen SDK picker: a listbox of every SDK, the popular ones as
// larger rows with their key type, the rest compact. Arrow, Home and End rove
// across the options and selection follows focus, as in SdkPicker.
const SdkList: FC<SdkListProps> = ({ onSelect, selected }) => {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const onKeyDown = (e: KeyboardEvent, lang: SdkLang) => {
    const index = SDK_LANGS.findIndex((l) => l.label === lang.label)
    const next = getRovingIndex(e.key, index, SDK_LANGS.length)
    if (next === null) return
    e.preventDefault()
    onSelect(SDK_LANGS[next])
    refs.current[SDK_LANGS[next].label]?.focus()
  }

  const renderOption = (lang: SdkLang, compact: boolean) => {
    const Logo = lang.logo
    const isSelected = lang.label === selected.label
    return (
      <NavItem
        key={lang.label}
        ref={(el) => {
          refs.current[lang.label] = el
        }}
        role='option'
        aria-selected={isSelected}
        tabIndex={isSelected ? 0 : -1}
        active={isSelected}
        size={compact ? 'compact' : 'default'}
        leading={<Logo />}
        description={compact ? undefined : getKeyTypeLabel(lang.keyType)}
        onClick={() => onSelect(lang)}
        onKeyDown={(e) => onKeyDown(e, lang)}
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
