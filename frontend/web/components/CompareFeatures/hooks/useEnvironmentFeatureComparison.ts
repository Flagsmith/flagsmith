import { useHasPermission } from 'common/providers/Permission'
import { useGetEnvironmentFeatureStateQuery } from 'common/services/useFeatureState'
import { Environment, FeatureState, ProjectFlag } from 'common/types/responses'
import Utils from 'common/utils/utils'
import { useToggleFeatureWithToast } from 'components/pages/features/hooks/useToggleFeatureWithToast'
import { compareFeatureStates } from 'components/CompareFeatures/compareFeatureStates'
import { getFeatureStateStatus } from 'components/CompareFeatures/featureStateStatus'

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
    permission: Utils.getManageFeaturePermission(
      Utils.changeRequestsEnabled(environment.minimum_change_request_approvals),
    ),
    tags: projectFlag.tags,
  })
  const [toggleFeature] = useToggleFeatureWithToast()

  const toggle = (
    flag: ProjectFlag,
    environmentFlag: FeatureState | undefined,
    onError?: () => void,
  ) => toggleFeature(flag, environmentFlag, environment, { onError })

  return {
    canManage,
    featureState: featureState.data,
    status: getFeatureStateStatus({
      data: featureState.data,
      isError: featureState.isError,
    }),
    toggle,
    ...compareFeatureStates(featureState.data, compareState.data),
  }
}
