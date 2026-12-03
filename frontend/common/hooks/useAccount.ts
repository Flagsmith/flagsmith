import { useSelector } from 'react-redux'
import { getStore, StoreStateType } from 'common/store'
import { AccountState } from 'common/accountSlice'

const selectAccount = (state: StoreStateType): AccountState => state.account

export const getAccount = (): AccountState =>
  selectAccount(getStore().getState())

export const useAccount = (): AccountState => useSelector(selectAccount)

// An organisation that forces 2FA blocks the app until the user sets it up.
// SAML and OAuth logins are exempt.
export const needsForcedTwoFactor = (account: AccountState): boolean =>
  !!account.user &&
  !account.twoFactorConfirmed &&
  !account.samlOrOauth &&
  account.user.organisations.some((org) => org.force_2fa)
