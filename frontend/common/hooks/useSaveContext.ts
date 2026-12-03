import type { SaveContext } from 'common/features/save/shared'
import { useAppStore } from './useAppDispatch'

// The Redux store from context, for the feature save functions.
export const useSaveContext = (): SaveContext => useAppStore()
