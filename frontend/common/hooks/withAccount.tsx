import React, { ComponentType } from 'react'
import { AccountState } from 'common/accountSlice'
import { useAccount } from './useAccount'
import { useAppDispatch } from './useAppDispatch'
import { Session, useSession } from 'common/account/useSession'
import { AppDispatch } from 'common/store'

export type AccountProps = {
  account: AccountState
  dispatch: AppDispatch
  session: Session
}

// For class components, which cannot call the hooks.
const withAccount = <P extends object>(
  Component: ComponentType<P & AccountProps>,
) => {
  const WithAccount = (props: P) => {
    const account = useAccount()
    const dispatch = useAppDispatch()
    const session = useSession()
    return (
      <Component
        {...props}
        account={account}
        dispatch={dispatch}
        session={session}
      />
    )
  }
  return WithAccount
}

export default withAccount
