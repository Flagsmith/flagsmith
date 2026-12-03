import React from 'react'
import { components, OptionProps } from 'react-select'
import { checkmarkCircle } from 'ionicons/icons'
import { IonIcon } from '@ionic/react'

export type SelectOptionData = {
  label?: React.ReactNode
  description?: React.ReactNode
  isDisabled?: boolean
  value?: unknown
  [key: string]: unknown
}

// Shows a tick next to the selected option.
const SelectOption = (props: OptionProps<SelectOptionData, boolean>) => {
  const { formatOptionLabel } = props.selectProps
  const labelContent = formatOptionLabel ? (
    formatOptionLabel(props.data, {
      context: 'menu',
      inputValue: props.selectProps.inputValue,
      selectValue: props.getValue(),
    })
  ) : (
    <>
      {props.data.label}
      <div className='text-small'>{props.data.description}</div>
    </>
  )
  return (
    <components.Option {...props}>
      <div
        className={`d-flex justify-content-between align-items-center ${
          props.data.isDisabled ? 'text-muted cursor-not-allowed' : ''
        }`}
      >
        <div>{labelContent}</div>
        {props.isSelected && (
          <IonIcon icon={checkmarkCircle} className='icon-action' />
        )}
      </div>
    </components.Option>
  )
}

export default SelectOption
