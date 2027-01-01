import { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { getStore } from 'common/store'
import { useGetAllEnvironmentsQuery } from 'common/services/useEnvironment'
import { featureStateService } from 'common/services/useFeatureState'
import { getComparedEnvironment } from 'components/CompareFeatures/utils/comparedEnvironment'

export const useComparedEnvironment = (projectId: number) => {
  const history = useHistory()
  const environments = useGetAllEnvironmentsQuery({ projectId })
  const [compareKey, setCompareKey] = useState<string>()
  const list = environments.data

  const onCloseEditModal = () => {
    history.replace({
      pathname: history.location.pathname,
      search: '?tab=feature-values',
    })
    // Edits in the modal save through the Flux feature store, which doesn't
    // invalidate feature states
    getStore().dispatch(
      featureStateService.util.invalidateTags([
        { id: 'LIST', type: 'FeatureState' },
      ]),
    )
  }

  return {
    compareTo: list && getComparedEnvironment(list, compareKey),
    environments: list,
    isError: environments.isError,
    onCloseEditModal,
    refetch: environments.refetch,
    setCompareKey,
  }
}
