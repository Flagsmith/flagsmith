import Loader from './Loader'
import Select from './Select'
import React, { FC, useMemo } from 'react'
import sortBy from 'lodash/sortBy'
import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'
import { ProjectFlag } from 'common/types/responses'

type FlagSelectProps = {
  projectId: number | string
  value?: number | null
  onChange: (id: number, flag: ProjectFlag) => void
  ignore?: number[]
  onlyInclude?: number
  disabled?: boolean
  placeholder?: string
}

type FlagOption = { flag: ProjectFlag; label: string; value: number }

const FlagSelect: FC<FlagSelectProps> = ({
  disabled,
  ignore,
  onChange,
  onlyInclude,
  placeholder,
  projectId,
  value,
}) => {
  const { data, isLoading } = useGetProjectFlagsQuery({
    project: `${projectId}`,
  })
  const options = useMemo(
    () =>
      sortBy(
        (data?.results ?? [])
          .map((v) => ({ flag: v, label: v.name, value: v.id }))
          .filter((v) => !(ignore || []).includes(v.value))
          .filter((v) => !onlyInclude || v.value === onlyInclude),
        (v) => v.label,
      ),
    [data, ignore, onlyInclude],
  )
  if (!data || isLoading) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }
  return (
    <Select
      value={value ? options.find((v) => v.value === value) : null}
      isDisabled={disabled}
      placeholder={placeholder}
      onChange={(v: FlagOption) => onChange(v.value, v.flag)}
      options={options}
    />
  )
}

export default FlagSelect
