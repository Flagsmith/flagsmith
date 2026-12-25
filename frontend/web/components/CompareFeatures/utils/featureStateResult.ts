import { FeatureState } from 'common/types/responses'

export type FeatureStateResult =
  | { status: 'ready'; data: FeatureState }
  | { status: 'loading' | 'error' | 'missing' }

// The environment feature state query returns null when there's no state
export const getFeatureStateResult = ({
  data,
  isError,
}: {
  data: FeatureState | null | undefined
  isError: boolean
}): FeatureStateResult => {
  if (isError) return { status: 'error' }
  if (data === undefined) return { status: 'loading' }
  if (data === null) return { status: 'missing' }
  return { data, status: 'ready' }
}
