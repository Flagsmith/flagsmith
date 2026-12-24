import React, { FC } from 'react'
import sortBy from 'lodash/sortBy'
import Loader from './Loader'
import Banner from './base/Banner'
import Button from './base/forms/Button'
import { ProjectFlag } from 'common/types/responses'
import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'

type FlagSelectProps = {
  projectId: number | string
  value?: number
  onChange: (id: number, flag: ProjectFlag) => void
  placeholder?: string
}

type FlagOption = { flag: ProjectFlag; label: string; value: number }

const FlagSelect: FC<FlagSelectProps> = ({
  onChange,
  placeholder,
  projectId,
  value,
}) => {
  const { currentData, isError, refetch } = useGetProjectFlagsQuery({
    project: `${projectId}`,
  })

  // A failed refetch keeps the list it already has
  if (isError && !currentData) {
    return (
      <Banner
        type='error'
        action={
          <Button theme='text' onClick={refetch}>
            Retry
          </Button>
        }
      >
        Couldn't load the features.
      </Banner>
    )
  }
  // Empty while another project's flags load, kept during a refetch
  if (!currentData) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }
  const options = sortBy(
    currentData.results.map(
      (v): FlagOption => ({ flag: v, label: v.name, value: v.id }),
    ),
    (v) => v.label,
  )
  return (
    <Select
      aria-label='Feature'
      value={value ? options.find((v) => v.value === value) : null}
      placeholder={placeholder}
      onChange={(v: FlagOption) => onChange(v.value, v.flag)}
      options={options}
    />
  )
}

export default FlagSelect
