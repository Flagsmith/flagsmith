import { CSSObjectWithLabel } from 'react-select'
import Select from 'components/Select'
import Row from 'components/base/grid/Row'
import React, { FC, useEffect } from 'react'
import TableFilter from './TableFilter'
import Utils from 'common/utils/utils'
import InputGroup from 'components/base/forms/InputGroup'
import useDebouncedSearch from 'common/useDebouncedSearch'

type TableFilterType = {
  value: {
    enabled: boolean | null
    valueSearch: string | null
  }
  isLoading?: boolean
  onChange: (value: TableFilterType['value']) => void
  className?: string
}

const enabledOptions = [
  {
    label: 'Any',
    value: null,
  },
  {
    label: 'Enabled',
    value: true,
  },
  {
    label: 'Disabled',
    value: false,
  },
]
const TableTagFilter: FC<TableFilterType> = ({
  className,
  isLoading,
  onChange,
  value,
}) => {
  const { search, searchInput, setSearchInput } = useDebouncedSearch(
    value?.valueSearch || '',
  )
  useEffect(() => {
    if ((search || '') !== (value.valueSearch || '')) {
      onChange({
        enabled: value.enabled,
        valueSearch: search,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, value])
  return (
    <div className={isLoading ? 'disabled' : ''}>
      <TableFilter
        label='Value'
        className={className}
        title={
          <Row>
            Value{' '}
            {(value.enabled !== null || !!value.valueSearch) && (
              <span className='mx-1 unread d-inline'>{1}</span>
            )}
          </Row>
        }
      >
        <div className='d-flex flex-column mx-0 py-0'>
          <div className='px-3 my-2'>
            <InputGroup
              title='Enabled State'
              className='mt-2'
              component={
                <Select
                  size='select-xxsm'
                  styles={{
                    control: (base: CSSObjectWithLabel) => ({
                      ...base,
                      height: 18,
                    }),
                  }}
                  onChange={(e: (typeof enabledOptions)[number]) => {
                    onChange({
                      enabled: e.value,
                      valueSearch: value.valueSearch,
                    })
                  }}
                  value={enabledOptions.find((v) => v.value === value.enabled)}
                  options={enabledOptions}
                />
              }
            />
            <InputGroup
              title='Feature Value'
              onChange={(e: InputEvent) => {
                setSearchInput(Utils.safeParseEventValue(e))
              }}
              tooltip='This will filter your features based on the remote configuration value you define.'
              inputProps={{ style: { height: 60 } }}
              value={searchInput}
              textarea
              className='full-width mt-2'
              type='text'
              size='xSmall'
              placeholder='Enter a feature value'
            />
          </div>
        </div>
      </TableFilter>
    </div>
  )
}

export default TableTagFilter
