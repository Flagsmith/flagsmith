import { FeatureState } from 'common/types/responses'

export type FeatureStateStatus = 'loading' | 'error' | 'missing' | 'ready'

// The environment feature state query returns null when there's no state
export const getFeatureStateStatus = ({
  data,
  isError,
}: {
  data: FeatureState | null | undefined
  isError: boolean
}): FeatureStateStatus => {
  if (isError) return 'error'
  if (data === undefined) return 'loading'
  if (data === null) return 'missing'
  return 'ready'
}
