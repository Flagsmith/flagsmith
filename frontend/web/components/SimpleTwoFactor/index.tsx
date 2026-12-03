import React, { FC } from 'react'
// qrcode.react 1.0.0 ships no type declarations.
// @ts-ignore
import QRCode from 'qrcode.react'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import Row from 'components/base/grid/Row'

type SimpleTwoFactorProps = {
  activationCode?: string
  activationQR?: string
  backupCodes?: string[] | null
  error?: boolean
  hasConfirmed: boolean
  hasEnabled: boolean
  isLoading: boolean
  // Callers type the event differently, as InputGroup does.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: (event: any) => void
  onDisable: () => void
  onEnable: () => void
  onRegister: () => void
  pin?: string
}

const SimpleTwoFactor: FC<SimpleTwoFactorProps> = ({
  activationCode,
  activationQR,
  backupCodes,
  error,
  hasConfirmed,
  hasEnabled,
  isLoading,
  onChange,
  onDisable,
  onEnable,
  onRegister,
  pin,
}) => (
  <div>
    {!hasEnabled && (
      <div>
        <div className='text-center'>
          <Button disabled={isLoading} onClick={onEnable} theme='secondary'>
            Enable Two-Factor Authentication
          </Button>
        </div>
      </div>
    )}
    {hasEnabled && !hasConfirmed && (
      <div>
        <Row
          style={{ flexWrap: 'nowrap', width: 'fit-content' }}
          className='panel--grey p-2'
        >
          <div className='mr-3'>
            <QRCode renderAs='svg' size={171} value={activationQR} />
          </div>
          <div className='ml-2 '>
            <div className='mb-1'>
              <strong>Can't scan the code?</strong>
            </div>
            <div className='fs-small lh-sm'>
              To add the entry manually, provide the following details to the
              application on your phone. Key: <strong>{activationCode}</strong>
            </div>
          </div>
        </Row>
        <div>
          <InputGroup
            className='mb-2 mt-3'
            inputProps={{
              className: 'full-width',
              error: error ? 'Invalid code' : undefined,
            }}
            onChange={onChange}
            value={pin}
            type='text'
            title='Pin code'
            isValid={!error}
          />
          <div className='text-right mt-4'>
            <Button disabled={isLoading} onClick={onRegister} theme='secondary'>
              Register with two-factor app
            </Button>
          </div>
        </div>
      </div>
    )}

    {hasConfirmed && (
      <div>
        <strong>Two Factor has been enabled</strong>
        <div className='text-right'>
          <Button disabled={isLoading} onClick={onDisable} theme='secondary'>
            Disable two-factor
          </Button>
        </div>
        {backupCodes && (
          <div>
            Should you ever lose your phone or access to your one time password
            secret, each of these recovery codes can be used one time each to
            regain access to your account. Please save them in a safe place, or
            you will lose access to your account.
            <ul>
              {backupCodes.map((code) => (
                <li key={code}>
                  <strong>{code}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )}
  </div>
)

SimpleTwoFactor.displayName = 'SimpleTwoFactor'

export default SimpleTwoFactor
