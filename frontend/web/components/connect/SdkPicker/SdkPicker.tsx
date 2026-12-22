import React, { FC, useState } from 'react'
import classNames from 'classnames'
import Icon from 'components/icons/Icon'
import Chip from 'components/base/Chip'
import ChipRadioGroup, { ChipRadioOption } from 'components/base/ChipRadioGroup'
import { colorIconSecondary } from 'common/theme/tokens'
import { SDK_LANGS, SdkLang, splitSdkLangs } from 'components/connect/sdkLangs'
import './SdkPicker.scss'

export type SdkPickerProps = {
  selected: SdkLang
  onSelect: (lang: SdkLang) => void
  // Text-only chips, for pages where the picker shares the space.
  plain?: boolean
}

const { popular: popularLangs, rest: moreLangs } = splitSdkLangs(SDK_LANGS)

const toOption = (lang: SdkLang): ChipRadioOption<string> => {
  const Logo = lang.logo
  return { id: lang.label, label: lang.label, leading: <Logo /> }
}

const toPlainOption = (lang: SdkLang): ChipRadioOption<string> => ({
  id: lang.label,
  label: lang.label,
})

const POPULAR_OPTIONS = popularLangs.map(toOption)
const MORE_OPTIONS = moreLangs.map(toOption)
const POPULAR_PLAIN = popularLangs.map(toPlainOption)
const MORE_PLAIN = moreLangs.map(toPlainOption)

// The language / framework picker: popular SDKs as quick pick chips with a
// "More" toggle pinned at the end of the first row, and the long tail opening as
// a second row beneath, so "More" never moves and open/close happens in place.
// Each row is its own radiogroup with Arrow/Home/End roving (selection follows
// focus); they share one value. The overflow row stays mounted for the
// open/close transition but is `inert` while collapsed, so keyboard and screen
// readers skip it.
const SdkPicker: FC<SdkPickerProps> = ({ onSelect, plain, selected }) => {
  const [moreOpen, setMoreOpen] = useState(false)

  const onChange = (label: string) => {
    const lang = SDK_LANGS.find((l) => l.label === label)
    if (lang) onSelect(lang)
  }

  return (
    <div
      role='group'
      aria-label='SDK'
      className='sdk-picker d-flex flex-column align-items-start'
    >
      <ChipRadioGroup
        aria-label='Popular SDKs'
        options={plain ? POPULAR_PLAIN : POPULAR_OPTIONS}
        value={selected.label}
        onChange={onChange}
        trailing={
          <Chip
            className='font-weight-medium'
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
          >
            {moreOpen ? 'Less' : 'More'}
            <Icon
              name={moreOpen ? 'chevron-up' : 'chevron-down'}
              width={14}
              fill={colorIconSecondary}
              aria-hidden
            />
          </Chip>
        }
      />
      <div
        className={classNames('sdk-picker__overflow', {
          'sdk-picker__overflow--open': moreOpen,
        })}
        inert={!moreOpen}
      >
        <ChipRadioGroup
          aria-label='More SDKs'
          className='pt-2'
          options={plain ? MORE_PLAIN : MORE_OPTIONS}
          value={selected.label}
          onChange={onChange}
        />
      </div>
    </div>
  )
}

export default SdkPicker
