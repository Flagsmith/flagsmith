import React, { ReactNode, useMemo, useState } from 'react'
import classNames from 'classnames'
import TableFilter from './TableFilter'
import TableFilterItem from './TableFilterItem'
import Input from 'components/base/forms/Input'
import Utils from 'common/utils/utils'
import { BodyText } from 'components/base/typography'

type TableFilterOption<T> = { label: string; value: T; subtitle?: string }

type SingleSelection<T> = {
  multiple?: false
  value: T
  onChange: (value: T) => void | Promise<void>
}

type MultipleSelection<T> = {
  multiple: true
  value: T[]
  onChange: (value: T[]) => void | Promise<void>
}

type TableFilterOptionsType<T extends string | number> = {
  title: ReactNode
  label?: string
  className?: string
  isLoading?: boolean
  options: TableFilterOption<T>[]
  showSearch?: boolean
} & (SingleSelection<T> | MultipleSelection<T>)

const TableFilterOptions = <T extends string | number>(
  props: TableFilterOptionsType<T>,
) => {
  const { className, isLoading, label, options, showSearch, title } = props
  const [filter, setFilter] = useState('')

  const filteredOptions = useMemo(() => {
    const lowerSearch = filter?.toLowerCase()
    return filter
      ? options.filter((v) => {
          return v.label.toLowerCase().includes(lowerSearch)
        })
      : options
  }, [options, filter])

  return (
    <div className={isLoading ? 'disabled' : ''}>
      <TableFilter
        title={title}
        label={label}
        className={classNames('user-select-none', className)}
      >
        {(close) => (
          <>
            {!!showSearch && (
              <div className='px-3 my-2'>
                <Input
                  onChange={(e) => {
                    setFilter(Utils.safeParseEventValue(e))
                  }}
                  className='full-width'
                  value={filter}
                  type='text'
                  size='xSmall'
                  placeholder='Search'
                  search
                />
                {!filteredOptions?.length && (
                  <BodyText muted className='text-center py-2'>
                    No results
                  </BodyText>
                )}
              </div>
            )}
            <div className='table-filter-list'>
              {filteredOptions.map((v) => (
                <TableFilterItem
                  key={v.value}
                  title={v.label}
                  subtitle={v.subtitle}
                  onClick={() => {
                    if (props.multiple) {
                      const selected = props.value || []
                      props.onChange(
                        selected.includes(v.value)
                          ? selected.filter((item) => item !== v.value)
                          : selected.concat([v.value]),
                      )
                    } else {
                      close()
                      props.onChange(v.value)
                    }
                  }}
                  isActive={
                    props.multiple
                      ? !!props.value?.includes(v.value)
                      : props.value === v.value
                  }
                />
              ))}
            </div>
          </>
        )}
      </TableFilter>
    </div>
  )
}

export default TableFilterOptions
