import { useMemo } from 'react'
import { AppDispatch } from 'common/store'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import {
  acceptInvite,
  confirmTwoFactor,
  createOrganisation,
  disableTwoFactor,
  enableTwoFactor,
  login,
  logout,
  oauthLogin,
  register,
  removeSessionOrganisation,
  replaceSessionOrganisation,
  resetPassword,
  restoreSession,
  selectOrganisation,
  twoFactorLogin,
  updateSubscription,
} from './session'

// The session flows bound to a dispatch, so callers call them directly.
export const bindSession = (dispatch: AppDispatch) => ({
  acceptInvite: (...args: Parameters<typeof acceptInvite>) =>
    dispatch(acceptInvite(...args)),
  confirmTwoFactor: (...args: Parameters<typeof confirmTwoFactor>) =>
    dispatch(confirmTwoFactor(...args)),
  createOrganisation: (...args: Parameters<typeof createOrganisation>) =>
    dispatch(createOrganisation(...args)),
  disableTwoFactor: () => dispatch(disableTwoFactor()),
  enableTwoFactor: () => dispatch(enableTwoFactor()),
  login: (...args: Parameters<typeof login>) => dispatch(login(...args)),
  logout: () => dispatch(logout()),
  oauthLogin: (...args: Parameters<typeof oauthLogin>) =>
    dispatch(oauthLogin(...args)),
  register: (...args: Parameters<typeof register>) =>
    dispatch(register(...args)),
  removeSessionOrganisation: (
    ...args: Parameters<typeof removeSessionOrganisation>
  ) => dispatch(removeSessionOrganisation(...args)),
  replaceSessionOrganisation: (
    ...args: Parameters<typeof replaceSessionOrganisation>
  ) => dispatch(replaceSessionOrganisation(...args)),
  resetPassword: (...args: Parameters<typeof resetPassword>) =>
    dispatch(resetPassword(...args)),
  restoreSession: (...args: Parameters<typeof restoreSession>) =>
    dispatch(restoreSession(...args)),
  selectOrganisation: (...args: Parameters<typeof selectOrganisation>) =>
    dispatch(selectOrganisation(...args)),
  twoFactorLogin: (...args: Parameters<typeof twoFactorLogin>) =>
    dispatch(twoFactorLogin(...args)),
  updateSubscription: (...args: Parameters<typeof updateSubscription>) =>
    dispatch(updateSubscription(...args)),
})

export type Session = ReturnType<typeof bindSession>

export const useSession = (): Session => {
  const dispatch = useAppDispatch()
  return useMemo(() => bindSession(dispatch), [dispatch])
}
