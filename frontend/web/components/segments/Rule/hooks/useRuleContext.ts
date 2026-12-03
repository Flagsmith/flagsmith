import { Operator } from 'common/types/responses'
import { getAllowedContextValuesForDropdown } from 'components/segments/Rule/utils'

export const useRuleContext = (
  operator: Operator['value'] | undefined,
  property: string,
) => {
  const allowedContextValues = getAllowedContextValuesForDropdown(operator)

  const isValueFromContext = allowedContextValues.some(
    (option) => option.value === property,
  )

  return { allowedContextValues, isValueFromContext }
}
