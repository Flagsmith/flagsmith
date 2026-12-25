import React, { FC, useState } from 'react'
import AccountProvider from 'common/providers/AccountProvider'
import Utils from 'common/utils/utils'
import TwoFactorSetup from './SimpleTwoFactor'

// What AccountProvider passes down for two-factor
type AccountState = {
  isSaving: boolean
  user: null | {
    backupCodes?: string[]
    twoFactor?: { qr_link: string; secret: string }
    twoFactorConfirmed?: boolean
    twoFactorEnabled?: boolean
  }
}

type AccountActions = {
  confirmTwoFactor: (
    pin: string,
    onError: () => void,
    isLoginPage: boolean,
  ) => void
  disableTwoFactor: () => void
  enableTwoFactor: () => void
}

type TwoFactorProps = {
  isLoginPage?: boolean
}

const TwoFactor: FC<TwoFactorProps> = ({ isLoginPage = false }) => {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)

  return (
    <div>
      <AccountProvider>
        {(
          { isSaving, user }: AccountState,
          {
            confirmTwoFactor,
            disableTwoFactor,
            enableTwoFactor,
          }: AccountActions,
        ) =>
          user && (
            <TwoFactorSetup
              pin={pin}
              error={error}
              onEnable={enableTwoFactor}
              onDisable={disableTwoFactor}
              backupCodes={user.backupCodes}
              hasConfirmed={!!user.twoFactorConfirmed}
              hasEnabled={!!user.twoFactorEnabled}
              activationQR={user.twoFactor?.qr_link}
              activationCode={user.twoFactor?.secret}
              isLoading={isSaving}
              onChange={(e) => setPin(Utils.safeParseEventValue(e))}
              onRegister={() => {
                setError(false)
                confirmTwoFactor(pin, () => setError(true), isLoginPage)
              }}
            />
          )
        }
      </AccountProvider>
    </div>
  )
}

export default TwoFactor
