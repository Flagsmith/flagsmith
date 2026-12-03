import { useDispatch, useStore } from 'react-redux'
import type { AppDispatch, AppStore } from 'common/store'

// The store's dispatch, typed so RTK Query thunks resolve.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()

// The store from context, for code that also reads state.
export const useAppStore = useStore.withTypes<AppStore>()
