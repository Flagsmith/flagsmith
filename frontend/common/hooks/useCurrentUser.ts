import { useSelector } from 'react-redux'
import { getStore, StoreStateType } from 'common/store'
import { SessionUser } from 'common/accountSlice'

const selectCurrentUser = (state: StoreStateType): SessionUser | undefined =>
  state.account.user ?? undefined

export const getCurrentUser = (): SessionUser | undefined =>
  selectCurrentUser(getStore().getState())

export const useCurrentUser = (): SessionUser | undefined =>
  useSelector(selectCurrentUser)
