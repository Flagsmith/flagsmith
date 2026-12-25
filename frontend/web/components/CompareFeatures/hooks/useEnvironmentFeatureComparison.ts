import { useHasPermission } from 'common/providers/Permission'
import { useGetEnvironmentFeatureStateQuery } from 'common/services/useFeatureState'
import { Environment, FeatureState, ProjectFlag } from 'common/types/responses'
import {
  changeRequestsEnabled,
  getManageFeaturePermission,
} from 'common/utils/featurePermission'
import { useToggleFeatureWithToast } from 'components/pages/features/hooks/useToggleFeatureWithToast'
import { compareFeatureStates } from 'components/CompareFeatures/utils/compareFeatureStates'
import { getFeatureStateResult } from 'components/CompareFeatures/utils/featureStateResult'

type UseEnvironmentFeatureComparisonParams = {
  compareTo: Environment
  environment: Environment
  projectFlag: ProjectFlag
}

export const useEnvironmentFeatureComparison = ({
  compareTo,
  environment,
  projectFlag,
}: UseEnvironmentFeatureComparisonParams) => {
  const featureState = useGetEnvironmentFeatureStateQuery({
    environmentId: environment.api_key,
    feature: projectFlag.id,
  })
  // Same request as the compared environment's own row, served from the cache
  const compareState = useGetEnvironmentFeatureStateQuery({
    environmentId: compareTo.api_key,
    feature: projectFlag.id,
  })
  const { permission: canManage } = useHasPermission({
    id: environment.api_key,
    level: 'environment',
    permission: getManageFeaturePermission(
      changeRequestsEnabled(environment.minimum_change_request_approvals),
    ),
    tags: projectFlag.tags,
  })
  const [toggleFeature] = useToggleFeatureWithToast()

  const toggle = (
    flag: ProjectFlag,
    environmentFlag: FeatureState | undefined,
    onError?: () => void,
  ) => toggleFeature(flag, environmentFlag, environment, { onError })

  const { sameEnabled, sameValue } = compareFeatureStates(
    featureState.currentData,
    compareState.currentData,
  )

  return {
    canManage,
    featureState: getFeatureStateResult({
      data: featureState.currentData,
      isError: featureState.isError,
    }),
    sameEnabled,
    sameValue,
    toggle,
  }
}
