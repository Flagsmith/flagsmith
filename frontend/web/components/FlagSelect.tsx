import React, { FC } from 'react'
import sortBy from 'lodash/sortBy'
import { ProjectFlag } from 'common/types/responses'

type FlagSelectProps = {
  flags: ProjectFlag[]
  value?: number
  onChange: (flag: ProjectFlag) => void
  placeholder?: string
}

type FlagOption = { flag: ProjectFlag; label: string; value: number }

const FlagSelect: FC<FlagSelectProps> = ({
  flags,
  onChange,
  placeholder,
  value,
}) => {
  const options = sortBy(
    flags.map((v): FlagOption => ({ flag: v, label: v.name, value: v.id })),
    (v) => v.label,
  )
  return (
    <Select
      aria-label='Feature'
      value={options.find((v) => v.value === value) ?? null}
      placeholder={placeholder}
      onChange={(v: FlagOption) => onChange(v.flag)}
      options={options}
    />
  )
}

export default FlagSelect
