import { useSession } from 'common/account/useSession'
import React, { FC, useState } from 'react'
import Utils from 'common/utils/utils'
import SimpleTwoFactor from './SimpleTwoFactor'
import { useAccount } from 'common/hooks/useAccount'

type TwoFactorProps = {
  isLoginPage?: boolean
}

const TwoFactor: FC<TwoFactorProps> = ({ isLoginPage }) => {
  const { confirmTwoFactor, disableTwoFactor, enableTwoFactor } = useSession()
  const account = useAccount()
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)

  return (
    <div>
      <div>
        <SimpleTwoFactor
          pin={pin}
          error={error}
          onEnable={enableTwoFactor}
          onDisable={disableTwoFactor}
          backupCodes={account.backupCodes}
          hasConfirmed={account.twoFactorConfirmed}
          hasEnabled={account.twoFactorEnabled}
          activationQR={account.twoFactorSetup?.qr_link}
          activationCode={account.twoFactorSetup?.secret}
          isLoading={account.status === 'saving'}
          onChange={(e: InputEvent) => setPin(Utils.safeParseEventValue(e))}
          onRegister={() => {
            setError(false)
            confirmTwoFactor(pin, () => setError(true), !!isLoginPage)
          }}
        />
      </div>
    </div>
  )
}

export default TwoFactor
