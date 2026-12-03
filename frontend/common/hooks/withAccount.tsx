import React, { ComponentType } from 'react'
import { AccountState } from 'common/accountSlice'
import { useAccount } from './useAccount'

export type AccountProps = {
  account: AccountState
}

// For class components, which cannot call the hook.
const withAccount = <P extends object>(
  Component: ComponentType<P & AccountProps>,
) => {
  const WithAccount = (props: P) => {
    const account = useAccount()
    return <Component {...props} account={account} />
  }
  return WithAccount
}

export default withAccount
