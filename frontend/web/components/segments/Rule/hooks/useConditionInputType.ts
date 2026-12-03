import { RuleContextValues } from 'common/types/rules.types'
import { Operator } from 'common/types/responses'

export const useConditionInputType = (
  operator: Operator['value'] | undefined,
  property: string | undefined,
) => {
  const showMultiEnvironmentSelect =
    operator === 'IN' && property === RuleContextValues.ENVIRONMENT_NAME

  const showSingleEnvironmentSelect =
    ['EQUAL', 'NOT_EQUAL'].includes(operator || '') &&
    property === RuleContextValues.ENVIRONMENT_NAME

  return {
    showMultiEnvironmentSelect,
    showSingleEnvironmentSelect,
  }
}
