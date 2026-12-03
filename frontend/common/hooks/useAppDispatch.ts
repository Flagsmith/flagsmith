import { useDispatch } from 'react-redux'
import { AppDispatch } from 'common/store'

// The store's dispatch, typed so RTK Query thunks resolve.
export const useAppDispatch = () => useDispatch<AppDispatch>()
