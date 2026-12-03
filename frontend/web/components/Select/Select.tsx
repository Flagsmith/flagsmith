import React, { FC, useEffect } from 'react'
import ReactSelect from 'react-select'
import Utils from 'common/utils/utils'
import { E2E } from 'common/utils/e2e'
import SelectOption from './SelectOption'

// Everything else is handed straight to react-select.
export type SelectProps = {
  autoSelect?: boolean
  className?: string
  components?: Record<string, unknown>
  'data-test'?: string
  // Callers pass their own option shapes, so these stay loose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dataTest?: (option: any) => string
  id?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange?: (option: any) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  options?: readonly any[]
  size?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

const Select: FC<SelectProps> = ({ className, ...props }) => {
  const { autoSelect, onChange, options, value } = props

  // Picks the first option once options arrive and nothing is chosen.
  useEffect(() => {
    if (autoSelect && options?.length && !value) {
      onChange?.(options[0])
    }
  })

  if (E2E) {
    return (
      <div>
        <input
          type='text'
          value={value && value.value}
          onChange={(e) => onChange?.({ value: Utils.safeParseEventValue(e) })}
          id={props.id}
          data-test={props['data-test']}
        />
        {options?.map((option, index) => (
          <a
            key={index}
            onClick={() => onChange?.(option)}
            data-test={
              props.dataTest
                ? props.dataTest(option)
                : `${props['data-test']}-option-${index}`
            }
          >
            {option.label}
          </a>
        ))}
      </div>
    )
  }
  return (
    <div className={className} onClick={(e) => e.stopPropagation()}>
      <ReactSelect
        className={`react-select ${props.size ? props.size : ''}`}
        classNamePrefix='react-select'
        {...props}
        components={{ Option: SelectOption, ...(props.components || {}) }}
      />
    </div>
  )
}

export default React.memo(Select)
