import Tooltip from 'components/Tooltip'
import { openModal2 } from 'components/modals/base/Modal'
import React, { useMemo } from 'react'
import classNames from 'classnames'
import Input from 'components/base/forms/Input'
import Icon from 'components/icons/Icon'
import Utils from 'common/utils/utils'

import { getDarkMode } from 'project/darkMode'
import EnvironmentSelectDropdown from './EnvironmentSelectDropdown'
import TextAreaModal from './TextAreaModal'
import { checkWhitespaceIssues } from 'components/segments/Rule/utils'
import { MultiSelect } from 'components/base/select/multi-select'
import { safeParseArray } from 'components/segments/Rule/utils/arrayUtils'
import { useGetEnvironmentsQuery } from 'common/services/useEnvironment'
import { useConditionInputType } from 'components/segments/Rule/hooks/useConditionInputType'
import { FlagsmithValue, Operator } from 'common/types/responses'

type RuleConditionValueInputProps = {
  'data-test'?: string
  value: string | number | boolean
  style?: React.CSSProperties
  placeholder?: string
  onChange?: (value: FlagsmithValue) => void
  disabled?: boolean
  readOnly?: boolean
  projectId?: number
  operator?: Operator['value']
  property?: string
  className?: string
}

const RuleConditionValueInput: React.FC<RuleConditionValueInputProps> = ({
  className,
  onChange,
  operator,
  projectId,
  property,
  value,
  ...props
}) => {
  const { data } = useGetEnvironmentsQuery(
    { projectId: projectId ?? 0 },
    { skip: !projectId },
  )
  const environmentOptions = useMemo(
    () =>
      data?.results
        ? data.results.map(({ name }) => ({ label: name, value: name }))
        : [],
    [data],
  )

  const { showMultiEnvironmentSelect, showSingleEnvironmentSelect } =
    useConditionInputType(operator, property)

  if (showMultiEnvironmentSelect) {
    const isLoading = !projectId || !data?.results

    return (
      <div className={className}>
        <MultiSelect
          selectedValues={isLoading ? [] : safeParseArray(value)}
          onSelectionChange={(selectedValues: string[]) => {
            onChange?.(selectedValues.join(','))
          }}
          placeholder={
            isLoading ? 'Loading environments...' : 'Select environments...'
          }
          options={environmentOptions}
          className='w-100'
          hideSelectedOptions={false}
          disabled={isLoading}
          inline
        />
      </div>
    )
  }

  if (showSingleEnvironmentSelect && projectId) {
    return (
      <div className={className}>
        <EnvironmentSelectDropdown
          value={value}
          onChange={(value: string) => onChange?.(value)}
          projectId={projectId}
          dataTest={props['data-test']}
        />
      </div>
    )
  }

  const whitespaceCheck = checkWhitespaceIssues(value, operator ?? undefined)
  const hasWarning = !!whitespaceCheck
  const isLongText = String(value).length >= 10

  const validate = () => {
    if (whitespaceCheck?.message) {
      return whitespaceCheck.message
    }
    if (isLongText) {
      return 'Click to edit text in a larger area'
    }
    return ''
  }

  const showIcon = hasWarning || isLongText
  const isDarkMode = getDarkMode()

  return (
    <div className={classNames('position-relative', className)}>
      <Input
        type='text'
        data-test={props['data-test']}
        name='rule-condition-value-input'
        aria-label='Rule condition value input'
        value={typeof value === 'boolean' ? String(value) : value}
        className='w-100'
        inputClassName={
          showIcon ? `pr-5 ${hasWarning ? 'border-warning' : ''}` : ''
        }
        style={{ width: '100%' }}
        onChange={(e) => {
          const value = Utils.safeParseEventValue(e)
          onChange?.(value)
        }}
      />
      {showIcon && (
        <div className='position-absolute' style={{ right: 5, top: 9 }}>
          <Tooltip
            title={
              <div
                className={`rule-value-icon flex ${
                  isDarkMode ? 'bg-white' : 'bg-black'
                } bg-opacity-10 rounded-2 p-1 cursor-pointer`}
                onClick={() => {
                  openModal2(
                    'Edit Value',
                    <TextAreaModal
                      value={value}
                      onChange={onChange}
                      operator={operator ?? undefined}
                    />,
                  )
                }}
              >
                <Icon
                  name={hasWarning ? 'warning' : 'expand'}
                  fill={
                    hasWarning
                      ? undefined
                      : `${isDarkMode ? '#fff' : '#1A2634'}`
                  }
                  width={18}
                  height={18}
                />
              </div>
            }
            place='top'
            effect='solid'
          >
            {validate()}
          </Tooltip>
        </div>
      )}
    </div>
  )
}

export default RuleConditionValueInput
